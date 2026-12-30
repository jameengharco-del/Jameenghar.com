#!/bin/bash
set -euo pipefail
base="$(cd "$(dirname "$0")" && pwd)"
if [ "$(uname -s)" != Darwin ] || [ "$(uname -m)" != arm64 ]; then
  echo "This setup targets Apple Silicon macOS." >&2
  exit 1
fi
mkdir -p "$base/bin" "$base/downloads" "$base/models"
fetch_verified() {
  local url="$1" dest="$2" digest="$3"
  if [ -f "$dest" ] && echo "$digest  $dest" | shasum -a 256 -c - >/dev/null 2>&1; then
    return
  fi
  curl -fL --retry 3 "$url" -o "$dest"
  echo "$digest  $dest" | shasum -a 256 -c -
}
fetch_verified "https://github.com/astral-sh/uv/releases/download/0.14.0/uv-aarch64-apple-darwin.tar.gz" \
  "$base/downloads/uv.tar.gz" "9f29a3f22aff771cb5695eb5e3f77e359177e6d09ea0278b0aa3928ec6b63fb1"
if [ ! -x "$base/bin/uv" ]; then
  tar -xzf "$base/downloads/uv.tar.gz" -C "$base/bin" --strip-components=1
fi
export UV_PYTHON_INSTALL_DIR="$base/python" UV_CACHE_DIR="$base/cache"
"$base/bin/uv" python install 3.11.18 --no-bin
python="$base/python/cpython-3.11.18-macos-aarch64-none/bin/python3.11"
if [ ! -x "$base/venv/bin/python" ]; then
  "$base/bin/uv" venv --python "$python" "$base/venv"
fi
"$base/bin/uv" pip install --python "$base/venv/bin/python" \
  kokoro-onnx==0.6.1 onnxruntime==1.32.0 imageio-ffmpeg==0.8.2 soundfile==0.14.0 pillow==13.0.0 qrcode==8.2
fetch_verified "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/kokoro-v1.0.int8.onnx" \
  "$base/models/kokoro-v1.0.int8.onnx" "ae315a79b623f244700e4afb9246c46a26066782e049ba174bf3ba433970ee9c"
fetch_verified "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/voices-v1.0.bin" \
  "$base/models/voices-v1.0.bin" "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d"
if [ ! -f "$base/logo.png" ] && [ -f "$base/../../../jameenghar-logo.png" ]; then
  cp "$base/../../../jameenghar-logo.png" "$base/logo.png"
fi
if [ ! -f "$base/logo.png" ]; then
  echo "JameenGhar logo is missing." >&2
  exit 1
fi
chmod +x "$base/render"
echo "Setup complete. Run the local studio with ./venv/bin/python studio.py"
