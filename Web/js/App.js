// Initialize global debug flag
window.debug = false;

// Universal input state
window.inputState = {
	isMoving: false,
	targetX: 0,
	targetY: 0,
	useJoystick: false,
	isDropping: false
};

var App = function(aSettings, aCanvas) {
	var app = this;
	
	var 	model,
			canvas,
			context,
			webSocket,
			webSocketService,
			mouse = {x: 0, y: 0, worldx: 0, worldy: 0, tadpole:null, clicking: false},
			keyNav = {x:0,y:0},
			messageQuota = 5
	;

	// Networking throttles (time-based, not frame-based) to reduce perceived latency
	// while keeping bandwidth under control.
	app._lastNetSendAt = 0;
	app._lastNetKeepAliveAt = 0;
	var scoreEl = document.getElementById('score-value');
	var questEl = document.getElementById('quest-progress');
	var boostEl = document.getElementById('boost-status');
	var gemsEl = document.getElementById('gems-value');
	var bonusEl = document.getElementById('bonus-status');
	
	var padWasActive = false;
	var journalDialog = document.getElementById('zt-journal');
	app.update = function() {
	  if (messageQuota < 5 && model.userTadpole.age % 50 == 0) { messageQuota++; }
	  var now = Date.now();
	  var bonusActive = model.bonusActiveUntil && now < model.bonusActiveUntil;
	  // Reset hover target each frame; Tadpole.update() will re-set it if needed.
	  mouse.tadpole = null;
	  // Always keep a world-space cursor position (used for hover UI, even when moving with arrow keys).
	  var mvp = getMouseWorldPosition();
	  mouse.worldx = mvp.x;
	  mouse.worldy = mvp.y;
	  if (model.boostUntil && now < model.boostUntil && model.userTadpole.targetMomentum > 0) {
			model.userTadpole.targetMomentum = model.userTadpole.maxMomentum * 1.8;
	  } else if (bonusActive && model.userTadpole.targetMomentum > 0) {
			model.userTadpole.targetMomentum = model.userTadpole.maxMomentum * 1.5;
	  } else if (model.userTadpole.targetMomentum > model.userTadpole.maxMomentum) {
			model.userTadpole.targetMomentum = model.userTadpole.maxMomentum;
	  }

		// Gamepad movement is optional and never overrides active keyboard/touch input.
		var journalOpen = journalDialog?.open === true;
		if(journalOpen){keyNav.x=keyNav.y=0;mouse.clicking=false;window.inputState.isMoving=false;window.inputState.useJoystick=false;model.userTadpole.targetMomentum=0;}
		var pad = (!journalOpen && !keyNav.x && !keyNav.y && !window.inputState.isMoving && !window.inputState.useJoystick) ? window.ZeroClient?.gamepad() : null;
		if (pad && !window.inputState.isDead) {
			model.userTadpole.targetMomentum = model.userTadpole.maxMomentum * pad.magnitude;
			padWasActive = true;
		} else if (padWasActive) {
			if (!keyNav.x && !keyNav.y && !window.inputState.isMoving && !window.inputState.useJoystick) model.userTadpole.targetMomentum = 0;
			padWasActive = false;
		}
		// Update usertadpole
		if (!window.inputState.isDead && !journalOpen) {
			if(pad) {
				model.userTadpole.userUpdate(model.tadpoles,model.userTadpole.x+pad.x,model.userTadpole.y+pad.y);
			} else if(keyNav.x != 0 || keyNav.y != 0) {
				model.userTadpole.userUpdate(model.tadpoles, model.userTadpole.x + keyNav.x,model.userTadpole.y + keyNav.y);
			}
			else {
				model.userTadpole.userUpdate(model.tadpoles, mouse.worldx, mouse.worldy);
			}
		} else if (model.userTadpole) {
			model.userTadpole.targetMomentum = 0;
		}
		
		// Send movement updates at a fixed rate (instead of "age % N")
		// This improves responsiveness especially at low FPS (e.g. 30fps) and
		// reduces the "~1s" perceived latency on other clients.
		if(!window.inputState.isDead && webSocketService.hasConnection && model.userTadpole) {
			var tNow = (window.performance && performance.now) ? performance.now() : Date.now();
			var isMoving = (model.userTadpole.targetMomentum > 0.01 || model.userTadpole.momentum > 0.01);
			var sendInterval = window.ZeroAdaptive ? window.ZeroAdaptive.movementInterval(isMoving) : (isMoving ? 50 : 200); // 20/s when moving, 5/s when idle
			var shouldSend = false;

			// Send when we have enough accumulated change
			if (model.userTadpole.changed > 0.25 && (tNow - app._lastNetSendAt) >= sendInterval) {
				shouldSend = true;
			}

			// Keep-alive while moving so other clients stay smooth even when change is small
			if (!shouldSend && isMoving && (tNow - app._lastNetKeepAliveAt) >= (window.ZeroAdaptive ? window.ZeroAdaptive.keepAliveInterval() : 120)) {
				shouldSend = true;
			}

			if (shouldSend) {
				if (webSocketService.sendUpdate(model.userTadpole) !== false) {
					model.userTadpole.changed = 0;
					app._lastNetSendAt = tNow;
					app._lastNetKeepAliveAt = tNow;
				}
			}
		}
		
		model.camera.update(model);
		
		// Update tadpoles
		for(id in model.tadpoles) {
			var tp = model.tadpoles[id];
			if (!tp || typeof tp.update !== 'function') { continue; }
			tp.update(mouse, model);
		}

		// Hover (creatures only): show cursor as a hand and enable nameplates on mouseover.
		var hoverMob = false;
		try {
			if (window.GameSystems && window.GameSystems.combat && typeof window.GameSystems.combat.updateHover === 'function') {
				hoverMob = window.GameSystems.combat.updateHover(mouse.worldx, mouse.worldy);
			}
		} catch (e) { hoverMob = false; }
		var hoverNpc = !!(mouse.tadpole && mouse.tadpole.hover && (mouse.tadpole.isNpc || mouse.tadpole.isOvule));
		if (canvas && canvas.style) {
			canvas.style.cursor = (hoverMob || hoverNpc) ? 'pointer' : 'default';
		}
		
		// Update waterParticles
		for(i in model.waterParticles) {
			model.waterParticles[i].update(model.camera.getOuterBounds(), model.camera.zoom);
		}
		
		// Update arrows
		for(i in model.arrows) {
			var cameraBounds = model.camera.getBounds();
			var arrow = model.arrows[i];
			arrow.update();
		}

		updateCollectibles();
		updateQuestUI();
		window.firstSwim?.update(model.userTadpole,journalOpen||window.inputState.isDead);
		window.ZeroClient?.observe(model.userTadpole,webSocketService.hasConnection&&!window.inputState.isDead);

		// NPC Ovule interaction
		var npc = model.tadpoles['npc-guide'];
		if (npc) {
			var dx = model.userTadpole.x - npc.x;
			var dy = model.userTadpole.y - npc.y;
			var npcDistance = Math.sqrt(dx * dx + dy * dy);
			npc.isClose = npcDistance < 30;
			
			// Allow re-triggering after 10 seconds cooldown
			var now = Date.now();
			if (!model.npcCooldownUntil) {
				model.npcCooldownUntil = 0;
			}
			
			if (!window.firstSwim?.active && npcDistance < 20 && now > model.npcCooldownUntil) {
				model.npcCooldownUntil = now + 10000; // 10 second cooldown
				if (window.openNpcDialog) {
					window.openNpcDialog();
				}
			}
		}
	};
	
	
	
	app.draw = function() {
		// Original game entities remain visible and interactive over the optional 3D backdrop.
		var immersive = window.ZeroClient?.draw(model,canvas) === true;
		model.camera.setupContext(immersive);
		
		// Draw waterParticles
		for(i in model.waterParticles) {
			model.waterParticles[i].draw(context);
		}

		drawCollectibles();
		if(!window.inputState.isDead)window.firstSwim?.draw(context,model.userTadpole);
		
		// Draw GameSystems (mobs, projectiles, loot)
		if (window.GameSystems && window.GameSystems.combat) {
			window.GameSystems.combat.draw(context, model.camera);
		}
		
		// Draw tadpoles
		for(id in model.tadpoles) {
			var tp = model.tadpoles[id];
			if (!tp || typeof tp.draw !== 'function') { continue; }
			tp.draw(context);
		}
		
		// Start UI layer (reset transform matrix)
		model.camera.startUILayer();
		
		// Draw arrows
		for(i in model.arrows) {
			model.arrows[i].draw(context, canvas);
		}
	};
		
	
	
	app.onSocketOpen = function(e) {
		console.log('Socket opened!', e);
		
		//FIXIT: Proof of concept. refactor!
		//uri = parseUri(document.location)
		//console.log(uri);
		//if ( uri.queryKey.oauth_token ) {
		//	app.authorize(uri.queryKey.oauth_token, uri.queryKey.oauth_verifier)						
		//}
		// end of proof of concept code.
	};
	
	app.onSocketClose = function(e) {
		//console.log('Socket closed!', e);
		webSocketService.connectionClosed();
	};
	
	app.onSocketMessage = function(e) {
		try {
			var data = JSON.parse(e.data);
			if (Array.isArray(data)) {
				var isBatch = data.length
					&& (Array.isArray(data[0]) || (data[0] && typeof data[0] === 'object' && data[0].type));
				if (isBatch) {
					for (var i = 0; i < data.length; i++) {
						webSocketService.processMessage(data[i]);
					}
				} else {
					webSocketService.processMessage(data);
				}
			} else {
				webSocketService.processMessage(data);
			}

		} catch(e) {}
	};

	var connectSocket = function() {
		var socket = new WebSocket(model.settings.socketServer);
		webSocket = socket;
		var timer = setTimeout(function() {
			if (socket.readyState < WebSocket.CLOSING && !webSocketService.hasConnection) socket.close();
		}, 12000);
		socket.onopen = app.onSocketOpen;
		socket.onclose = function(e) {
			clearTimeout(timer);
			if (socket === webSocket) app.onSocketClose(e);
		};
		socket.onmessage = function(e) {
			if (socket !== webSocket) return;
			app.onSocketMessage(e);
			if (webSocketService.hasConnection) clearTimeout(timer);
		};
		if (!webSocketService) {
			webSocketService = new WebSocketService(model, webSocket, connectSocket);
		} else {
			webSocketService.setSocket(webSocket);
		}
		// Expose for other modules (inventory/loot/spells)
		window.webSocketService = webSocketService;
	};
	
	app.sendMessage = function(msg) {
	  
	  if (messageQuota>0) {
	    messageQuota--;
	    webSocketService.sendMessage(msg);
	  }
	  
	}
	
	app.authorize = function(token,verifier) {
		webSocketService.authorize(token,verifier);
	}

	app.requestPlayerList = function() {
		webSocketService.requestPlayerList();
	}

	app.sendPrivateMessage = function(targetId, message) {
		webSocketService.sendPrivateMessage(targetId, message);
	}

	app.setPvpEnabled = function(enabled) {
		webSocketService.sendPvpToggle(enabled);
	}

	app.sendEliteHit = function(mobId, damage) {
		webSocketService.sendEliteHit(mobId, damage);
	}

	app.sendSpell = function(spellId, x, y, angle) {
		webSocketService.sendSpell(spellId, x, y, angle);
	}
	
	app.mousedown = function(e) {
		if (window.inputState.isDead) {
			return;
		}
		// Ignore if touching UI elements
		if (e.target && e.target.closest && e.target.closest('#game-ui, .panel, #virtual-joystick, #boost-btn, #chat-container')) {
			return;
		}
		
		e.preventDefault();
		mouse.clicking = true;
		window.inputState.isMoving = true;
		window.inputState.useJoystick = false;

		// Update mouse position
		mouse.x = e.clientX;
		mouse.y = e.clientY;

		if(mouse.tadpole && mouse.tadpole.hover && mouse.tadpole.onclick(e)) {
            return;
		}
		if(model.userTadpole && (e.which == 1 || e.button === 0 || e.type === 'mousedown')) {
			model.userTadpole.momentum = model.userTadpole.targetMomentum = model.userTadpole.maxMomentum;
		}
	};
	
	app.mouseup = function(e) {
		mouse.clicking = false;
		window.inputState.isMoving = false;
		if(model.userTadpole) {
			model.userTadpole.targetMomentum = 0;
		}
	};
	
	app.mousemove = function(e) {
		if (window.inputState.isDead) {
			return;
		}
		// Always update mouse position for direction, even without click
		mouse.x = e.clientX;
		mouse.y = e.clientY;
		
		// If mouse is held down and not using joystick, keep moving
		if (mouse.clicking && !window.inputState.useJoystick) {
			window.inputState.isMoving = true;
			if (model.userTadpole && model.userTadpole.targetMomentum === 0) {
				model.userTadpole.momentum = model.userTadpole.targetMomentum = model.userTadpole.maxMomentum;
			}
		}
	};

	app.keydown = function(e) {
		if (window.inputState.isDead) {
			return;
		}
		// Don't handle keys if typing in input
		var targetTag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
		if (targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select' || targetTag === 'button') {
			return;
		}
		
		// Arrow keys only for movement (hotbar uses A/Z/E/R)
		if(e.keyCode == keys.up) {
			keyNav.y = -1;
			model.userTadpole.momentum = model.userTadpole.targetMomentum = model.userTadpole.maxMomentum;
			e.preventDefault();
		}
		else if(e.keyCode == keys.down) {
			keyNav.y = 1;
			model.userTadpole.momentum = model.userTadpole.targetMomentum = model.userTadpole.maxMomentum;
			e.preventDefault();
		}
		else if(e.keyCode == keys.space) {
			// Space is handled by the hotbar system (slot R) in game.js; prevent page scroll
			e.preventDefault();
		}
		else if(e.keyCode == keys.left) {
			keyNav.x = -1;
			model.userTadpole.momentum = model.userTadpole.targetMomentum = model.userTadpole.maxMomentum;
			e.preventDefault();
		}
		else if(e.keyCode == keys.right) {
			keyNav.x = 1;
			model.userTadpole.momentum = model.userTadpole.targetMomentum = model.userTadpole.maxMomentum;
			e.preventDefault();
		}
	};
	app.keyup = function(e) {
		if(e.keyCode == keys.up || e.keyCode == keys.down) {
			keyNav.y = 0;
			if(keyNav.x == 0 && keyNav.y == 0) {
				model.userTadpole.targetMomentum = 0;
			}
			e.preventDefault();
		}
		else if(e.keyCode == keys.left || e.keyCode == keys.right) {
			keyNav.x = 0;
			if(keyNav.x == 0 && keyNav.y == 0) {
				model.userTadpole.targetMomentum = 0;
			}
			e.preventDefault();
		}
	};
	
	app.touchstart = function(e) {
		if (window.inputState.isDead) {
			return;
		}
		// Don't handle touch if on UI elements (joystick handles its own events)
		if (e.target && e.target.closest && e.target.closest('#game-ui, .panel, #virtual-joystick, #boost-btn, #chat-container')) {
			return;
		}
		
		e.preventDefault();
		mouse.clicking = true;
		window.inputState.isMoving = true;
		window.inputState.useJoystick = false;
		
		var touch = e.changedTouches ? e.changedTouches.item(0) : e.touches[0];
		if (touch) {
			mouse.x = touch.clientX;
			mouse.y = touch.clientY;
		}
		
		if(model.userTadpole) {
			model.userTadpole.momentum = model.userTadpole.targetMomentum = model.userTadpole.maxMomentum;
		}
	}
	app.touchend = function(e) {
		// Don't stop if joystick is still active
		if (window.inputState.useJoystick) return;
		
		mouse.clicking = false;
		window.inputState.isMoving = false;
		// Clear touch cursor position so hover-only labels don't stick on mobile after lifting the finger.
		mouse.x = -9999;
		mouse.y = -9999;
		if(model.userTadpole) {
			model.userTadpole.targetMomentum = 0;
		}
	}
	app.touchmove = function(e) {
		if (window.inputState.isDead) {
			return;
		}
		// Don't update if using joystick
		if (window.inputState.useJoystick) return;
		
		// Don't handle touch if on UI elements
		if (e.target && e.target.closest && e.target.closest('#game-ui, .panel, #virtual-joystick, #boost-btn, #chat-container')) {
			return;
		}
		
		e.preventDefault();
		
		var touch = e.changedTouches ? e.changedTouches.item(0) : e.touches[0];
		if (touch) {
			mouse.x = touch.clientX;
			mouse.y = touch.clientY;
		}
		
		// Ensure movement continues
		if (model.userTadpole && window.inputState.isMoving) {
			model.userTadpole.momentum = model.userTadpole.targetMomentum = model.userTadpole.maxMomentum;
		}
	}

	app.console = function(e) {
		if(e.keyCode == 64){
		console.log('Hello ' + e.keyCode);
		e.preventDefault();
		}
	};


	app.shott = function(e) {
		if(e.keyCode == keys.space) {
			console.log('shott ' + e.keyCode);

			e.preventDefault();
		}
	};


	app.resize = function(e) {
		resizeCanvas();
		if (model.camera) {
			model.camera.updateBounds(canvas.width, canvas.height);
		}
	};

	// Visual particles only: no entity, collision, score or simulation change.
	app.setParticleBudget = function(count) {
		count = Math.max(0, Math.min(150, Math.floor(count)));
		while (model.waterParticles.length < count) model.waterParticles.push(new WaterParticle());
		if (model.waterParticles.length > count) model.waterParticles.length = count;
	};

	// Expose model for external access
	app.model = null;
	
	var getMouseWorldPosition = function() {
		// Support virtual joystick - calculate world position from joystick direction
		if (window.inputState.useJoystick && window.joystickTarget) {
			// Joystick gives a direction, so we calculate a target point in that direction
			var joyX = window.joystickTarget.dx || 0;
			var joyY = window.joystickTarget.dy || 0;
			
			// Target is tadpole position + joystick direction * distance
			return {
				x: model.userTadpole.x + joyX * 100,
				y: model.userTadpole.y + joyY * 100
			};
		}
		
		// Standard mouse/touch position converted to world coordinates
		var canvasRect = canvas.getBoundingClientRect();
		var scaleX = canvas.width / canvasRect.width;
		var scaleY = canvas.height / canvasRect.height;
		
		var canvasX = (mouse.x - canvasRect.left) * scaleX;
		var canvasY = (mouse.y - canvasRect.top) * scaleY;
		
		return {
			x: (canvasX + (model.camera.x * model.camera.zoom - canvas.width / 2)) / model.camera.zoom,
			y: (canvasY + (model.camera.y * model.camera.zoom - canvas.height / 2)) / model.camera.zoom
		};
	}
	
	var resizeCanvas = function() {
		var devicePixelRatio = window.devicePixelRatio || 1;
		var isAndroid = /Android/i.test(navigator.userAgent || '');
		var maxDpr = isAndroid ? 1.25 : 1.5;
		var dpr = Math.min(devicePixelRatio, maxDpr);
		var w = window.innerWidth;
		var h = window.innerHeight;
		canvas.width = Math.floor(w * dpr);
		canvas.height = Math.floor(h * dpr);
		canvas.style.width = w + 'px';
		canvas.style.height = h + 'px';
		context.setTransform(1, 0, 0, 1, 0, 0);
		context.scale(dpr, dpr);
	};

	var updateCollectibles = function() {
		if (!model.collectibles) {
			model.collectibles = [];
		}
		ensureCollectibles();
		updateCommonOrbs();
		var now = Date.now();
		var bonusMagnet = model.bonusActiveUntil && now < model.bonusActiveUntil ? 10 : 0;
		for (var j = model.collectibles.length - 1; j >= 0; j--) {
			var orb = model.collectibles[j];
			var dx = model.userTadpole.x - orb.x;
			var dy = model.userTadpole.y - orb.y;
			if (Math.sqrt(dx * dx + dy * dy) < model.userTadpole.size + orb.r + bonusMagnet) {
				model.collectibles.splice(j, 1);
				model.score += 1;
				if (model.questCollected < model.questTarget) {
					model.questCollected += 1;
				}
				if (model.questCollected >= model.questTarget) {
					handleQuestComplete();
				}
				
				// Update GameSystems quests
				if (window.GameSystems && window.GameSystems.questManager) {
					window.GameSystems.questManager.updateProgress('collect', 'orb', 1);
					window.GameSystems.playerStats.orbsCollected++;
				}
			}
		}

		if (model.commonOrbs) {
			for (var k = model.commonOrbs.length - 1; k >= 0; k--) {
				var commonOrb = model.commonOrbs[k];
				if (model.collectedCommonOrbs[commonOrb.id]) {
					continue;
				}
				var dxCommon = model.userTadpole.x - commonOrb.x;
				var dyCommon = model.userTadpole.y - commonOrb.y;
				if (Math.sqrt(dxCommon * dxCommon + dyCommon * dyCommon) < model.userTadpole.size + commonOrb.r + bonusMagnet) {
					model.collectedCommonOrbs[commonOrb.id] = true;
					applyCommonBonus(commonOrb);
					// Broadcast to other players
					if (webSocketService && webSocketService.sendOrbCollected) {
						webSocketService.sendOrbCollected(commonOrb.id);
					}
				}
			}
		}
	};

	var drawCollectibles = function() {
		if (!model.collectibles) {
			return;
		}
		var now = Date.now();
		for (var i = 0; i < model.collectibles.length; i++) {
			var orb = model.collectibles[i];
			var pulse = 1 + Math.sin(now * 0.004 + orb.pulseOffset) * 0.2;
			var radius = orb.r * pulse;
			context.beginPath();
			var gradient = context.createRadialGradient(orb.x - 2, orb.y - 2, 1, orb.x, orb.y, radius);
			gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
			gradient.addColorStop(1, 'rgba(140,230,222,0.7)');
			context.fillStyle = gradient;
			context.arc(orb.x, orb.y, radius, 0, Math.PI * 2);
			context.fill();
		}

		drawCommonOrbs();
	};

	var updateQuestUI = function() {
		if (scoreEl) {
			scoreEl.textContent = model.score;
		}
		if (gemsEl) {
			gemsEl.textContent = model.gems;
		}
		if (questEl) {
			questEl.textContent = 'Collecte ' + model.questCollected + ' / ' + model.questTarget + ' orbes';
		}
		if (boostEl) {
			var now = Date.now();
			boostEl.textContent = model.boostCooldownUntil && now < model.boostCooldownUntil ? 'Recharge' : 'Prêt';
		}
		if (bonusEl) {
			var now = Date.now();
			if (model.bonusActiveUntil && now < model.bonusActiveUntil) {
				bonusEl.textContent = 'Bonus commun : actif';
			} else {
				var remaining = model.commonOrbSeed ? ((model.commonOrbSeed + 1) * model.commonOrbCycleDuration - now) : 0;
				var seconds = Math.max(1, Math.ceil(remaining / 1000));
				bonusEl.textContent = 'Bonus commun : en carte (' + seconds + 's)';
			}
		}
	};

	var handleQuestComplete = function() {
		model.gems += 1;
		localStorage.setItem('tadpole_gems', model.gems);
		
		// Track quests completed
		var questsCompleted = parseInt(localStorage.getItem('tadpole_quests_completed') || '0', 10);
		questsCompleted += 1;
		localStorage.setItem('tadpole_quests_completed', questsCompleted.toString());
		
		showToast('Quête terminée ! +1 Gemme');
		unlockNextColor();
		model.questCollected = 0;
		model.questTarget += 2;
		
		// After 3rd quest, offer color choice if not already chosen
		var hasChosenColor = localStorage.getItem('tadpole_color_chosen');
		if (questsCompleted === 3 && !hasChosenColor) {
			setTimeout(function() {
				if (window.showColorUnlockPanel) {
					window.showColorUnlockPanel();
				}
			}, 1500);
		}
	};

	var showToast = function(message) {
		var container = document.getElementById('toast-container');
		if (!container) {
			return;
		}
		var toast = document.createElement('div');
		toast.className = 'toast';
		toast.textContent = message;
		container.appendChild(toast);
		setTimeout(function() {
			if (toast.parentNode) {
				toast.parentNode.removeChild(toast);
			}
		}, 2500);
	};

	var unlockNextColor = function() {
		var palette = ['#9ad7ff', '#8ce6de', '#f7d6ff', '#ffd59e', '#b8ffb0'];
		var unlocked = JSON.parse(localStorage.getItem('tadpole_colors') || '[]');
		var next = palette.find(function(color) { return unlocked.indexOf(color) === -1; });
		if (next) {
			unlocked.push(next);
			localStorage.setItem('tadpole_colors', JSON.stringify(unlocked));
			if (window.addUnlockedColor) {
				window.addUnlockedColor(next);
			}
			showToast('Nouvelle couleur débloquée');
		}
	};

	var ensureCollectibles = function() {
		if (!model.collectibleTargetCount) {
			model.collectibleTargetCount = 20;
		}
		var bounds = model.camera.getOuterBounds();
		var padding = 240;
		var minDistance = 100;
		var maxAttempts = 12;
		while (model.collectibles.length < model.collectibleTargetCount) {
			var orb = spawnOrbInBounds(bounds, padding, minDistance, model.collectibles, maxAttempts);
			if (!orb) {
				break;
			}
			model.collectibles.push(orb);
		}
	};

	var spawnOrbInBounds = function(bounds, padding, minDistance, existing, maxAttempts) {
		for (var attempt = 0; attempt < maxAttempts; attempt++) {
			var x = bounds[0].x - padding + Math.random() * (bounds[1].x - bounds[0].x + padding * 2);
			var y = bounds[0].y - padding + Math.random() * (bounds[1].y - bounds[0].y + padding * 2);
			if (!isFarFromOrbs(x, y, minDistance, existing)) {
				continue;
			}
			var dxUser = model.userTadpole.x - x;
			var dyUser = model.userTadpole.y - y;
			if (Math.sqrt(dxUser * dxUser + dyUser * dyUser) < 120) {
				continue;
			}
			return {
				x: x,
				y: y,
				r: 2 + Math.random() * 2.6,
				pulseOffset: Math.random() * Math.PI * 2
			};
		}
		return null;
	};

	var isFarFromOrbs = function(x, y, minDistance, orbs) {
		for (var i = 0; i < orbs.length; i++) {
			var dx = orbs[i].x - x;
			var dy = orbs[i].y - y;
			if (Math.sqrt(dx * dx + dy * dy) < minDistance) {
				return false;
			}
		}
		return true;
	};

	var updateCommonOrbs = function() {
		var now = Date.now();
		var seed = Math.floor(now / model.commonOrbCycleDuration);
		if (seed !== model.commonOrbSeed) {
			model.commonOrbSeed = seed;
			model.commonOrbs = buildCommonOrbs(seed);
			model.collectedCommonOrbs = {};
		}
	};

	var buildCommonOrbs = function(seed) {
		var rng = seededRandom(seed);
		var count = 6;
		var orbs = [];
		for (var i = 0; i < count; i++) {
			var angle = rng() * Math.PI * 2;
			var radius = 360 + rng() * 920;
			var x = Math.cos(angle) * radius;
			var y = Math.sin(angle) * radius;
			var type = rng() > 0.5 ? 'boost' : 'score';
			orbs.push({
				id: seed + '-' + i,
				x: x,
				y: y,
				r: 4 + rng() * 2.5,
				type: type,
				pulseOffset: rng() * Math.PI * 2
			});
		}
		return orbs;
	};

	var drawCommonOrbs = function() {
		if (!model.commonOrbs) {
			return;
		}
		var now = Date.now();
		for (var i = 0; i < model.commonOrbs.length; i++) {
			var orb = model.commonOrbs[i];
			if (model.collectedCommonOrbs[orb.id]) {
				continue;
			}
			var pulse = 1 + Math.sin(now * 0.003 + orb.pulseOffset) * 0.25;
			var radius = orb.r * pulse;
			context.beginPath();
			var baseColor = orb.type === 'boost' ? 'rgba(255,214,137,0.9)' : 'rgba(186,137,255,0.9)';
			var glowColor = orb.type === 'boost' ? 'rgba(255,214,137,0.3)' : 'rgba(186,137,255,0.3)';
			var gradient = context.createRadialGradient(orb.x - 2, orb.y - 2, 1, orb.x, orb.y, radius + 6);
			gradient.addColorStop(0, baseColor);
			gradient.addColorStop(1, glowColor);
			context.fillStyle = gradient;
			context.arc(orb.x, orb.y, radius + 2, 0, Math.PI * 2);
			context.fill();

			context.beginPath();
			context.strokeStyle = 'rgba(255,255,255,0.6)';
			context.lineWidth = 1;
			context.arc(orb.x, orb.y, radius + 6, 0, Math.PI * 2);
			context.stroke();
		}
	};

	var applyCommonBonus = function(orb) {
		var now = Date.now();
		if (orb.type === 'boost') {
			model.bonusActiveUntil = now + 6000;
			showToast('Bonus commun : turbo !');
		} else {
			model.score += 5;
			showToast('Bonus commun : +5 score');
		}
	};

	var seededRandom = function(seed) {
		var t = seed + 0x6D2B79F5;
		return function() {
			t += 0x6D2B79F5;
			var r = Math.imul(t ^ t >>> 15, 1 | t);
			r ^= r + Math.imul(r ^ r >>> 7, 61 | r);
			return ((r ^ r >>> 14) >>> 0) / 4294967296;
		};
	};
	
	// Constructor
	(function(){
		canvas = aCanvas;
		context = canvas.getContext('2d');
		resizeCanvas();
		
		model = new Model();
		model.settings = aSettings;
		
		model.userTadpole = new Tadpole();
		model.userTadpole.id = -1;
		model.tadpoles[model.userTadpole.id] = model.userTadpole;

		model.collectibles = [];
		model.score = 0;
		model.questTarget = 5;
		model.questCollected = 0;
		model.boostUntil = 0;
		model.boostCooldownUntil = 0;
		model.bonusActiveUntil = 0;
		model.commonOrbCycleDuration = 20000;
		model.commonOrbs = [];
		model.commonOrbSeed = null;
		model.collectedCommonOrbs = {};
		model.gems = parseInt(localStorage.getItem('tadpole_gems') || '0', 10);
		
		model.waterParticles = [];
		app.setParticleBudget(window.ZeroAdaptive ? window.ZeroAdaptive.profile().particles : 150);
		
		model.camera = new Camera(canvas, context, model.userTadpole.x, model.userTadpole.y);
		
		model.arrows = {};
		
		// Create NPC guide (Ovule)
		var npcGuide = new Tadpole();
		npcGuide.id = 'npc-guide';
		npcGuide.name = 'Ovule';
		npcGuide.color = '#f6d28c';
		npcGuide.x = 80;
		npcGuide.y = 80;
		npcGuide.size = 6;
		npcGuide.isNpc = true;
		npcGuide.isOvule = true;
		npcGuide.momentum = 0;
		npcGuide.targetMomentum = 0;
		model.tadpoles[npcGuide.id] = npcGuide;
		model.npcTriggered = false;
		
		// Expose model for external access
		app.model = model;
		
		// Initialize user tadpole with saved data
		var savedName = localStorage.getItem('tadpole_name');
		var savedColor = localStorage.getItem('tadpole_color');
		if (savedName) {
			model.userTadpole.name = savedName;
		}
		if (savedColor) {
			model.userTadpole.color = savedColor;
		}
		
		connectSocket();
	})();
}
