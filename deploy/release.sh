#!/usr/bin/env bash
# Run as the deployment user (ubuntu). Only system configuration needs sudo.
set -Eeuo pipefail
umask 022
base=/opt/xyyg
site=/etc/nginx/conf.d/xyyg.online.conf
unit=/etc/systemd/system/xyyg.service
runtime=/usr/local/lib/xyyg/node
envfile=/etc/xyyg/xyyg.env
source_dir=$(cd "$(dirname "$0")/.." && pwd -P)
action=${1:-install}
if [[ $action != install && $action != rollback && $action != configure ]]; then
    echo "Usage: bash deploy/release.sh [install|configure|rollback]" >&2
    exit 2
fi
cd "$base"
exec 9>"$base/.release.lock"
flock -n 9 || { echo "Another release is running." >&2; exit 1; }
if [[ -e current && ! -L current ]]; then
    echo "$base/current must be a symlink." >&2
    exit 1
fi
sudo -v
mkdir -p releases
previous=$(readlink -e current || true)
if [[ -L current && $previous != "$base/releases/"* ]]; then
    echo "Invalid current release." >&2
    exit 1
fi

init_settings() {
    if sudo test -e "$envfile"; then return; fi
    local inherited
    inherited=$(sudo systemctl show xyyg --property=Environment --value 2>/dev/null || true)
    # Import numeric overrides from the old unit and its drop-ins only.
    awk -v old="$inherited" '
        BEGIN {
            n=split(old, entries, " ")
            for (i=1; i<=n; i++) {
                if (entries[i] ~ /^(PORT|MAX_CLIENTS|MAX_PEERS)=[0-9]+$/) {
                    split(entries[i], pair, "=")
                    values[pair[1]]=pair[2]
                }
            }
        }
        { split($0, field, "="); print (field[1] in values ? field[1] "=" values[field[1]] : $0) }
    ' "$release/deploy/xyyg.env.example" > "$release/backup/initial.env"
    sudo install -d -m 755 "$(dirname "$envfile")"
    sudo install -m 640 "$release/backup/initial.env" "$envfile"
}

configured_port() {
    sudo cat "$envfile" | "$runtime" "$1/serve.mjs" --check-config
}

install_site() {
    sed -E "s|(proxy_pass http://127[.]0[.]0[.]1:)[0-9]+;|\\1$2;|" "$1" > "$recovery/next.conf"
    sudo install -m 644 "$recovery/next.conf" "$site"
}

point_current() {
    local target=$1
    if [[ -n $target ]]; then
        ln -s "$target" "$base/.current.$$"
        mv -Tf "$base/.current.$$" "$base/current"
    elif [[ -L current ]]; then
        unlink "$base/current"
    fi
}

snapshot() {
    local dest=$1
    mkdir -m 700 "$dest"
    printf '%s\n' "$previous" > "$dest/target"
    if sudo test -f "$site"; then sudo cat "$site" > "$dest/site"; fi
    if sudo test -f "$unit"; then sudo cat "$unit" > "$dest/unit"; fi
}

restore() {
    local saved=$1 target port=52150
    target=$(cat "$saved/target")
    if [[ -n $target ]]; then
        [[ $target == "$base/releases/"* && -d $target ]] || return 1
    fi
    if [[ -n $target && -f $saved/site && -f $saved/unit ]] && grep -q '^EnvironmentFile=' "$saved/unit"; then
        port=$(configured_port "$target")
        install_site "$saved/site" "$port"
    elif [[ -f $saved/site ]]; then
        sudo install -m 644 "$saved/site" "$site"
        port=$(sed -nE 's/.*proxy_pass http:\/\/127[.]0[.]0[.]1:([0-9]+);.*/\1/p' "$saved/site" | head -n 1)
    else
        sudo rm -f "$site"
    fi
    if [[ -f $saved/unit ]]; then
        sudo install -m 644 "$saved/unit" "$unit"
    else
        sudo systemctl disable --now xyyg
        sudo rm -f "$unit"
    fi
    point_current "$target"
    sudo nginx -t
    sudo systemctl daemon-reload
    if [[ -f $saved/unit ]]; then
        sudo systemctl restart xyyg
        curl -fsS --retry 5 --retry-connrefused --retry-delay 1 --max-time 4 \
            "http://127.0.0.1:${port:-52150}/" -o /dev/null
    fi
    sudo systemctl reload nginx
}

recover() {
    trap - EXIT
    echo "Switch failed. Restoring the previous configuration." >&2
    if [[ -n $previous && -f $previous/backup/active.env ]]; then
        sudo install -m 640 "$previous/backup/active.env" "$envfile"
    fi
    restore "$recovery"
    exit 1
}

if [[ $action == rollback ]]; then
    [[ -n $previous && -f $previous/backup/target ]] || {
        echo "No previous deployment recorded." >&2
        exit 1
    }
    saved="$previous/backup"
    if [[ ! -f $saved/unit ]]; then
        echo "This is the first installation. No application to roll back to." >&2
        exit 1
    fi
    recovery=$(mktemp -d "$base/releases/rollback-XXXXXXXX")/backup
    snapshot "$recovery"
    trap recover EXIT
    restore "$saved"
    trap - EXIT
    echo "Restored the previous deployment."
    exit 0
fi

if [[ $action == configure ]]; then
    [[ -n $previous && $previous == "$source_dir" ]] || {
        echo "Run configure from /opt/xyyg/current/deploy/release.sh" >&2
        exit 1
    }
    release=$previous
    recovery=$(mktemp -d "$base/releases/config-XXXXXXXX")/backup
else
    (cd "$source_dir" && sha256sum --check --strict SHA256SUMS)
    if [[ -n $previous ]] && cmp -s "$source_dir/SHA256SUMS" "$previous/SHA256SUMS" &&
        (cd "$previous" && sha256sum --check --status SHA256SUMS) &&
        sudo cmp -s "$envfile" "$previous/backup/active.env" &&
        curl -fsS --max-time 3 "http://127.0.0.1:$(configured_port "$previous")/health" >/dev/null; then
        echo "Already running $previous"
        exit 0
    fi

    release=$(mktemp -d "$base/releases/$(date -u +%Y%m%d-%H%M%S)-XXXXXXXX")
    chmod 755 "$release"
    install -m 644 "$source_dir"/{serve.mjs,server.mjs,package.json,package-lock.json,SHA256SUMS} "$release/"
    cp -a "$source_dir/dist" "$release/dist"
    install -d "$release/deploy"
    install -m 644 "$source_dir"/deploy/{xyyg.conf,xyyg.service,xyyg.env.example,release.sh,README.md} "$release/deploy/"
    if [[ ! -x $runtime ]]; then
        sudo install -D -m 0755 "$(command -v node)" "$runtime"
    fi
    (
        cd "$release"
        sha256sum --check --status SHA256SUMS
        npm ci --omit=dev --no-audit --no-fund
        "$runtime" --check serve.mjs
        "$runtime" --input-type=module -e "import './server.mjs'"
    )
    recovery="$release/backup"
fi
snapshot "$recovery"
if [[ $action == install ]]; then init_settings; fi
port=$(configured_port "$release")
trap recover EXIT
if [[ $action == install ]]; then
    install_site "$release/deploy/xyyg.conf" "$port"
    sudo install -m 644 "$release/deploy/xyyg.service" "$unit"
else
    install_site "$recovery/site" "$port"
fi
sudo nginx -t
if [[ $action == install ]]; then
    point_current "$release"
    sudo systemctl daemon-reload
    sudo systemctl enable xyyg
fi
sudo systemctl restart xyyg
curl -fsS --retry 6 --retry-connrefused --retry-delay 1 --max-time 4 \
    "http://127.0.0.1:$port/health"
echo
sudo systemctl reload nginx

# Wait for new workers, then verify the actual HTML and its cache policy.
https=(curl -sS --max-time 5 --noproxy '*' --resolve xyyg.online:443:127.0.0.1)
check_site() {
    "${https[@]}" -f -D "$release/backup/headers" https://xyyg.online/ |
        cmp -s - "$release/dist/index.html" || return 1
    grep -qi '^Cache-Control: no-cache' "$release/backup/headers" &&
        grep -qi '^ETag:' "$release/backup/headers"
}
for attempt in 1 2 3 4 5; do
    if check_site; then break; fi
    if [[ $attempt == 5 ]]; then echo "HTTPS content check failed." >&2; exit 1; fi
    sleep 1
done
etag=$(awk 'tolower($1)=="etag:" {print $2}' "$release/backup/headers" | tr -d '\r')
cached=$("${https[@]}" -o /dev/null -w '%{http_code}' -H "If-None-Match: $etag" https://xyyg.online/)
private=$("${https[@]}" -o /dev/null -w '%{http_code}' https://xyyg.online/health)
echo "Cache revalidation: $cached, public /health: $private"
[[ $cached == 304 && $private == 404 ]]
(
    cd "$release"
    "$runtime" --input-type=module <<'JS'
import {WebSocket} from 'ws';
import {once} from 'node:events';
const socket = new WebSocket('wss://127.0.0.1/play', {
  servername: 'xyyg.online',
  headers: {Host: 'xyyg.online'},
  origin: 'https://xyyg.online',
  handshakeTimeout: 5000
});
await once(socket, 'open');
socket.close(1000);
JS
)
sudo cat "$envfile" > "$release/backup/active.env.new"
mv -f "$release/backup/active.env.new" "$release/backup/active.env"
trap - EXIT
echo "Active release: $release"
