#!/bin/sh
# Build the Arts white/detail files and paired views from one checkout.
set -eu

if [ "$#" -lt 2 ] || [ "$#" -gt 3 ]; then
    echo "Usage: sh $0 REPO_ROOT NEW_OUTPUT [EXISTING_VIEW_FRAMES]" >&2
    exit 2
fi

repo_root=$(CDPATH= cd "$1" && pwd -P)
service="$repo_root/services/world-xmu"
arts="$service/source-code/blender/arts"
five_views="$repo_root/.agents/skills/world-create-blender-model/scripts/five_views.py"
blender=${BLENDER:-blender}
bun=${BUN:-bun}
frame_directory=
if [ "$#" -eq 3 ]; then
    frame_directory=$(CDPATH= cd "$3" && pwd -P)
fi

mkdir "$2"
output=$(CDPATH= cd "$2" && pwd -P)
cd "$service"
export WORLD_XMU_DATA_DIRECTORY="$output/isolated"

run_blender() {
    "$blender" --background --factory-startup --disable-autoexec -t 4 "$@"
}

"$bun" "$arts/schedule.mjs" "$output/planes.json"
run_blender --python-exit-code 1 --python "$arts/build.py" -- "$output/planes.json" "$output"
run_blender "$output/arts-white.blend" --python-exit-code 1 --python "$arts/build.py" \
    -- "$output/planes.json" "$output" --detail

render_section() {
    code=$1
    collection=$2
    yaw=$3
    if [ -n "$frame_directory" ]; then
        set -- --frame "$frame_directory/white-$code/views.json"
    else
        set -- --yaw "$yaw" --size 1600
    fi
    run_blender "$output/arts-white.blend" --python-exit-code 1 --python "$five_views" \
        -- --collection "$collection" --out "$output/white-$code" "$@"
    run_blender "$output/arts-detail.blend" --python-exit-code 1 --python "$five_views" \
        -- --collection "$collection" --out "$output/detail-$code" \
        --frame "$output/white-$code/views.json"
}

render_section 074 '074 艺术学院' -92.9794
render_section west '西院与艺术广场' -92.9794
render_section school '教学楼群与天台' 2.7502
render_section sea '临海音乐厅与咖啡厅' 6.3017
