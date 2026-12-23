Median milliseconds, with the 95th percentile in brackets. Node v22.24.0, Intel(R) Xeon(R) Processor, 2026-12-23.

| Question | Relate | SQLite | LadybugDB | graphology | Plain JavaScript |
|---|---:|---:|---:|---:|---:|
| Open 100 separate stores and give each one 50 facts | 289 (335) | 76.3 (107) | 1327 (2212) | 11.0 (18.8) | 1.50 (4.39) |
| Ask one of those 100 where a fact came from, back to the source | 0.074 (0.13) | 0.011 (0.017) | 0.97 (6.58) | 0.001 (0.004) | <0.001 (<0.001) |
| Load a map: 1,600 rooms, 3,120 doors | 80.5 (95.7) | 24.2 (37.1) | 36.4 (48.1) | 8.03 (13.6) | 0.41 (1.35) |
| Read one room | 0.014 (0.017) | 0.003 (0.004) | 0.063 (0.10) | <0.001 (0.001) | <0.001 (<0.001) |
| Change one room | 0.28 (0.47) | 0.006 (0.008) | 0.15 (0.23) | <0.001 (0.001) | <0.001 (<0.001) |
| Rooms next door | 0.025 (0.035) | 0.003 (0.003) | 0.23 (0.33) | 0.002 (0.005) | <0.001 (<0.001) |
| Shortest way across the whole map | 0.25 (0.33) | 45.3 (74.0) | 8.98 (12.1) | 1.44 (2.50) | 0.098 (0.14) |
| Shortest way that avoids blocked rooms | 1.04 (1.13) | 60.7 (62.0) | 14.1 (14.7) | 4.19 (4.94) | 0.11 (0.14) |
| How many rooms are within 5 steps | 0.85 (1.02) | 0.10 (0.16) | 1.72 (1.87) | 0.17 (0.43) | 0.005 (0.013) |
| How many rooms are still connected to the capital through your own land | 117 (127) | 2.02 (2.39) | 25.7 (26.7) | 3.15 (3.73) | 0.096 (0.13) |
| Common ancestors of two animals, 5 generations back | 1.42 (1.75) | 0.081 (0.10) | 2.53 (2.74) | 0.11 (0.14) | 0.009 (0.014) |
| Who can open this door, through nested groups | 0.14 (0.40) | 0.035 (0.091) | 1.51 (2.10) | 0.014 (0.061) | <0.001 (0.004) |
| Friends and their friends who share a rival | 0.050 (0.077) | 0.027 (0.052) | 0.91 (1.04) | 0.059 (0.14) | 0.002 (0.008) |
| Copy the whole map and change one room in the copy | 62.8 (65.0) | 0.13 (0.18) | 104 (107) | 3.10 (9.30) | 0.68 (0.74) |
| Shortest way across the whole map, remodelled |  | 8.60 (9.83) |  |  |  |
| Shortest way that avoids blocked rooms, remodelled | 0.27 (0.48) | 7.44 (8.07) |  |  |  |
| How many rooms are still connected to the capital through your own land, remodelled | 0.37 (0.64) |  |  |  |  |
| Start the engine | 39.3 | 16.9 | 138 | 0.018 | 0.020 |
| Memory of the empty engine | 19.3 MB | 8.4 MB | 34.9 MB | nothing | nothing |
| Memory added by the 100 stores | 7.3 MB | 4.0 MB | 913 MB | 5.4 MB | 0.9 MB |
| Download | 17.37 MB, 5.80 MB gzipped | 0.91 MB, 0.42 MB gzipped | 27.26 MB, 4.69 MB gzipped | 0.07 MB, 0.01 MB gzipped | nothing |
