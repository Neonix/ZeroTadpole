FROM node:24-bookworm-slim AS client
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY client ./client
COPY scripts ./scripts
RUN npm run build:immersion

FROM php:8.3-cli-bookworm
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends unzip && rm -rf /var/lib/apt/lists/* \
    && docker-php-ext-install pcntl
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
COPY . .
RUN composer install --no-dev --prefer-dist --no-interaction --optimize-autoloader \
    && php -r 'exit(extension_loaded("pcntl") && extension_loaded("posix") ? 0 : 1);' \
    && chown -R www-data:www-data /app
COPY --from=client /src/Web/vendor /app/Web/vendor
USER www-data
EXPOSE 8080 8282
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s CMD php -r '$ctx=stream_context_create(["http"=>["timeout"=>3]]);exit(@file_get_contents("http://127.0.0.1:8080/",false,$ctx)===false?1:0);'
CMD ["php","start.php","start"]
