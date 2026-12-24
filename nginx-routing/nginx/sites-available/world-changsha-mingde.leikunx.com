# The workstation supplies precompressed files. Stock Nginx does not need
# a Brotli module, a JavaScript runtime or an on-request compressor here.
map $http_accept_encoding $mingde_suffix {
    default "";
    "~*(^|,)\s*br\s*(;\s*q=(1(\.0+)?|0?\.\d*[1-9]\d*))?\s*(,|$)" .br;
    "~*(^|,)\s*gzip\s*(;\s*q=(1(\.0+)?|0?\.\d*[1-9]\d*))?\s*(,|$)" .gz;
}

# try_files sets $uri to the file actually selected, including fallback to
# identity when a sidecar does not exist. Keep the requested MIME type.
map $uri $mingde_encoding {
    default "";
    ~\.br$ br;
    ~\.gz$ gzip;
}
map $uri $mingde_vary {
    default "";
    ~^/assets/.+\.(js|css|glb|bin)(\.(br|gz))?$ Accept-Encoding;
}
map $uri $mingde_disposition {
    default "";
    ~^/assets/.+\.(glb|bin)(\.(br|gz))?$ inline;
}
map $uri $mingde_cache {
    default "no-cache";
    ~^/api/ "";
    "~^/assets/.+-[A-Za-z0-9_-]{8}\.(js|css|glb|webp|bin|png|woff2)(\.(br|gz))?$" "public, max-age=31536000, immutable";
}

server {
    listen 80;
    listen [::]:80;
    server_name world-changsha-mingde.leikunx.com;
    if ($host != world-changsha-mingde.leikunx.com) { return 404; }
    location ^~ /.well-known/acme-challenge/ { root /var/www/acme; }
    location / { return 308 https://world-changsha-mingde.leikunx.com$request_uri; }
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name world-changsha-mingde.leikunx.com;
    if ($host != world-changsha-mingde.leikunx.com) { return 404; }

    ssl_certificate /etc/letsencrypt/live/world-changsha-mingde.leikunx.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/world-changsha-mingde.leikunx.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:WorldTLS:10m;
    ssl_session_timeout 1d;

    root /srv/world/services/world-changsha-mingde/dist/client;
    client_max_body_size 8k;
    gzip off;
    etag on;
    sendfile on;
    add_header Referrer-Policy strict-origin-when-cross-origin always;
    add_header X-Frame-Options SAMEORIGIN always;
    add_header X-Content-Type-Options nosniff always;
    add_header Cache-Control $mingde_cache;
    add_header Vary $mingde_vary;
    add_header Content-Encoding $mingde_encoding;
    add_header Content-Disposition $mingde_disposition;

    location ^~ /api/ {
        proxy_pass http://127.0.0.1:3028;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Connection "";
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_intercept_errors off;
    }

    location = / { try_files /index.html =404; }
    location = /index.html { return 308 /$is_args$args; }
    location = /white.html { try_files $uri =404; }
    location = /campus.html { return 308 /campus$is_args$args; }
    location = /campus { try_files /index.html =404; }
    location = /sky-view { try_files /index.html =404; }
    location = /sky_view { try_files /index.html =404; }
    location ~ ^/(favicon\.svg|favicon\.ico|favicon-192\.png|apple-touch-icon\.png|robots\.txt|sitemap\.xml|map-data\.json)$ {
        try_files $uri =404;
    }
    # Only missing hashed scripts, styles and named Sculta assets may use the prior client.
    # Named locations keep the original MIME type and encoding negotiation.
    location ~ "^/assets/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.js$" {
        types { }
        default_type application/javascript;
        try_files $uri$mingde_suffix $uri @mingde_prior_js;
    }
    location ~ "^/assets/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.css$" {
        types { }
        default_type text/css;
        try_files $uri$mingde_suffix $uri @mingde_prior_css;
    }
    location @mingde_prior_js {
        root /srv/world/services/world-changsha-mingde-previous/dist/client;
        types { }
        default_type application/javascript;
        try_files $uri$mingde_suffix $uri =404;
    }
    location @mingde_prior_css {
        root /srv/world/services/world-changsha-mingde-previous/dist/client;
        types { }
        default_type text/css;
        try_files $uri$mingde_suffix $uri =404;
    }
    # A pre-upgrade whitebox may load its own sandbox after the switch.
    # Keep only the four hashed Sculta kit names eligible for model fallback.
    location ~ "^/assets/(architecture|mingde|sports|lakeside)-[A-Za-z0-9_-]{8}\.glb$" {
        types { }
        default_type model/gltf-binary;
        try_files $uri$mingde_suffix $uri @mingde_prior_glb;
    }
    location @mingde_prior_glb {
        root /srv/world/services/world-changsha-mingde-previous/dist/client;
        types { }
        default_type model/gltf-binary;
        try_files $uri$mingde_suffix $uri =404;
    }
    # Old gallery tabs assemble the exact matching projection parts.
    # Keep the other binary payloads in the active release only.
    location ~ "^/assets/ortho-(gate|clock|library|gym)-[0-9]+-[A-Za-z0-9_-]{8}\.bin$" {
        types { }
        default_type application/octet-stream;
        try_files $uri$mingde_suffix $uri @mingde_prior_projection;
    }
    location @mingde_prior_projection {
        root /srv/world/services/world-changsha-mingde-previous/dist/client;
        types { }
        default_type application/octet-stream;
        try_files $uri$mingde_suffix $uri =404;
    }
    location ~ ^/assets/[\w.-]+\.bin$ {
        types { }
        default_type application/octet-stream;
        try_files $uri$mingde_suffix $uri =404;
    }
    location ~ ^/assets/[\w.-]+\.(webp|png|svg|woff2)$ {
        try_files $uri =404;
    }
    location / { return 404; }
}
