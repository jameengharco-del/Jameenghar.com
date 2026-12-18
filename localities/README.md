# Locality search data

The India locality index is derived from [GeoNames](https://www.geonames.org/)
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Names and
coordinates are filtered, deduplicated and rounded to four decimal places.
It includes Rajasthan, populated towns, and neighbourhoods near larger cities.
Coverage is incomplete. Users can always pan the map and select a nearby area.

To rebuild, download `IN.zip`, `admin1CodesASCII.txt` and `admin2Codes.txt` from
the [GeoNames export directory](https://download.geonames.org/export/dump/),
then run `python scripts/build-localities.py <input-directory> localities`.
Each letter shard contains name, latitude, longitude, district and state.
