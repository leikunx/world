# The workstation supplies precompressed files. Stock Nginx does not need
# a Brotli module, a JavaScript runtime or an on-request compressor here.
map $http_accept_encoding $sjtu_suffix {
    default "";
    "~*(^|,)\s*br\s*(;\s*q=(1(\.0+)?|0?\.\d*[1-9]\d*))?\s*(,|$)" .br;
    "~*(^|,)\s*gzip\s*(;\s*q=(1(\.0+)?|0?\.\d*[1-9]\d*))?\s*(,|$)" .gz;
}

# try_files sets $uri to the file actually selected, including fallback to
# identity when a sidecar does not exist. Keep the requested MIME type.
map $uri $sjtu_encoding {
    default "";
    ~\.br$ br;
    ~\.gz$ gzip;
}
map $uri $sjtu_vary {
    default "";
    ~^/assets/.+\.(js|css)(\.(br|gz))?$ Accept-Encoding;
}
map $uri $sjtu_disposition {
    default "";
    ~^/assets/.+\.(glb|bin)(\.(br|gz))?$ inline;
}
map $uri $sjtu_cache {
    default "no-cache";
    ~^/(api|_telemetry)/ "";
    "~^/assets/.+-[A-Za-z0-9_-]{8}\.(js|css|glb|webp|bin)(\.(br|gz))?$" "public, max-age=31536000, immutable";
}

# Relay just the three anonymous Analytics endpoints. Keep the game API,
# visitor cookies and URL parameters out of the cross-site request.
map "$request_method:$uri" $sjtu_metrics_method {
    default 0;
    "GET:/_telemetry/client.js" 1;
    "GET:/_telemetry/config" 1;
    "POST:/_telemetry/v2/track" 1;
}
map "$request_method:$http_origin" $sjtu_metrics_origin {
    default 0;
    ~^GET: 1;
    "POST:https://world-sjtu.leikunx.com" 1;
}

server {
    listen 80;
    listen [::]:80;
    server_name world-sjtu.leikunx.com;
    if ($host != world-sjtu.leikunx.com) { return 404; }
    location ^~ /.well-known/acme-challenge/ { root /var/www/acme; }
    location / { return 308 https://world-sjtu.leikunx.com$request_uri; }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name world-sjtu.leikunx.com;
    if ($host != world-sjtu.leikunx.com) { return 404; }

    ssl_certificate /etc/letsencrypt/live/world-sjtu.leikunx.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/world-sjtu.leikunx.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:WorldTLS:10m;
    ssl_session_timeout 1d;

    root /srv/world/services/world-sjtu/dist/client;
    # Keep one generation of immutable chunks available to open tabs.
    # Pin the installed release verified before this upgrade (docs/sjtu.md).
    set $sjtu_prior /srv/world/releases/world-sjtu/0e0f573c7bc9ae4350295fb54902185185ff62d7/dist/client;
    client_max_body_size 8k;
    gzip off;
    etag on;
    sendfile on;
    add_header Referrer-Policy strict-origin-when-cross-origin always;
    add_header X-Frame-Options SAMEORIGIN always;
    add_header X-Content-Type-Options nosniff always;
    add_header Cache-Control $sjtu_cache;
    add_header Vary $sjtu_vary;
    add_header Content-Encoding $sjtu_encoding;
    add_header Content-Disposition $sjtu_disposition;

    location ^~ /api/ {
        proxy_pass http://127.0.0.1:3036;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_intercept_errors off;
    }

    location ~ ^/_telemetry/(client\.js|config|v2/track)$ {
        if ($sjtu_metrics_method = 0) { return 405; }
        if ($sjtu_metrics_origin = 0) { return 403; }
        if ($args != "") { return 400; }
        client_max_body_size 2k;
        client_body_buffer_size 2k;
        proxy_pass_request_headers off;
        proxy_set_header Host analytics.leikunx.com;
        proxy_set_header X-Telemetry-Host $host;
        proxy_set_header Origin $http_origin;
        proxy_set_header Content-Type application/json;
        proxy_hide_header Set-Cookie;
        proxy_ssl_server_name on;
        proxy_ssl_verify on;
        proxy_ssl_verify_depth 3;
        proxy_ssl_trusted_certificate /etc/ssl/certs/ca-certificates.crt;
        proxy_connect_timeout 5s;
        proxy_read_timeout 10s;
        proxy_send_timeout 10s;
        proxy_buffering off;
        proxy_next_upstream off;
        proxy_pass https://analytics.leikunx.com;
        access_log off;
    }

    location = / { try_files /index.html =404; }
    location = /index.html { return 308 /$is_args$args; }
    location = /campus { try_files /index.html =404; }
    location = /campus.html { return 308 /campus$is_args$args; }
    location = /sky_view { try_files /index.html =404; }
    location = /sky_view/ { return 308 /sky_view$is_args$args; }
    location = /sky-view { try_files /index.html =404; }
    location = /sky-view/ { return 308 /sky-view$is_args$args; }
    location ~ ^/(favicon\.svg|robots\.txt|sitemap\.xml)$ {
        try_files $uri =404;
    }
    location ~ ^/assets/[\w.-]+\.js$ {
        types { }
        default_type application/javascript;
        try_files $uri$sjtu_suffix $uri @sjtu_prior_js;
    }
    location ~ ^/assets/[\w.-]+\.css$ {
        types { }
        default_type text/css;
        try_files $uri$sjtu_suffix $uri @sjtu_prior_css;
    }
    location ~ ^/assets/[\w.-]+\.glb$ {
        types { }
        default_type model/gltf-binary;
        try_files $uri @sjtu_prior_model;
    }
    location ~ ^/assets/[\w.-]+\.bin$ {
        types { }
        default_type application/octet-stream;
        try_files $uri @sjtu_prior_model;
    }
    location ~ ^/assets/[\w.-]+\.(webp)$ {
        try_files $uri @sjtu_prior_model;
    }
    # Never fall back to an older HTML document, API, or arbitrary path.
    location @sjtu_prior_js {
        if ($sjtu_cache = "no-cache") { return 404; }
        root $sjtu_prior;
        types { }
        default_type application/javascript;
        try_files $uri$sjtu_suffix $uri =404;
    }
    location @sjtu_prior_css {
        if ($sjtu_cache = "no-cache") { return 404; }
        root $sjtu_prior;
        types { }
        default_type text/css;
        try_files $uri$sjtu_suffix $uri =404;
    }
    location @sjtu_prior_model {
        if ($sjtu_cache = "no-cache") { return 404; }
        root $sjtu_prior;
        types {
            model/gltf-binary glb;
            application/octet-stream bin;
            image/webp webp;
        }
        try_files $uri =404;
    }
    location / { return 404; }
}
