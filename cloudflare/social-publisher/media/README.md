# JameenGhar local video renderer

This Mac has a private Python environment with Kokoro ONNX and FFmpeg. The
renderer uses the original local property video, public facts, the JameenGhar
logo and an official property URL. It generates the voice-over locally. It
removes the source audio and does not add music or new property footage.

## Render

On this Mac, double-click `outputs/JameenGhar Renderer.command` to open the
local form. Keep its Terminal window open while rendering. The form runs
on this Mac and saves completed videos in `renders/`.

Run `./render --help` from this directory. For example, replace the paths and
URL with an approved listing's actual values:

```sh
./render --source /path/to/original.mp4 --facts /path/to/public-facts.json \
  --property-url https://jameenghar.com/PROPERTY-PATH \
  --logo ../social-publisher/jameenghar-logo.png --output /path/to/new-video.mp4
```

The example facts file shows the accepted field names. Only provide facts
approved for public use. The output is a 1080x1920 H.264/AAC MP4, at most
60 seconds. Rendering stops if the voice-over does not fit the source clip.
Review the footage and output for private details before publication. The
script does not upload or publish anything.

## Components

- Kokoro v1.0 int8 and voice pack, Apache 2.0 model
- kokoro-onnx 0.6.1, ONNX Runtime 1.32.0
- imageio-ffmpeg 0.8.2, bundled FFmpeg 9.0
- Python 3.11.18, Pillow 13.0.0, SoundFile 0.14.0

Model files and the virtual environment stay on this Mac. Keep the upstream
licenses and notices with any redistributed binaries. The bundled FFmpeg
build enables GPL components.

## Smart Matching review

Start the local studio with `./venv/bin/python studio.py` and keep its window
open. It listens on 127.0.0.1:8765 only. In the Owner workspace, use Check
platform connections for read-only credential checks. For an approved listing,
choose Render on this Mac, review the full video, then confirm the privacy
review to save it to the social queue. The browser may request local network
access. The local studio never receives Firebase or social tokens.

The Worker publishing endpoint is disabled by default. Platform credentials
belong in Cloudflare secrets. Enabling publishing requires verified provider
access and a reviewed video. YouTube uploads through the adapter are private.
If delivery is uncertain, check the platform before retrying.
