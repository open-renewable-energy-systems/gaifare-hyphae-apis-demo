# GAIFARE / HYPHAE APIS Integration Demo

**Live Demo:** [https://open-renewable-energy-systems.github.io/gaifare-hyphae-apis-demo](https://open-renewable-energy-systems.github.io/gaifare-hyphae-apis-demo)

An interactive demonstration of [GAIFARE](https://github.com/open-renewable-energy-systems/gaifare) (Generative AI For Autonomous Renewable Energy) integrated with [HYPHAE APIS](https://github.com/hyphae/APIS) (Autonomous Power Interchange System) — a real peer-to-peer energy sharing backend.

---

## Screenshots

### GAIFARE / HYPHAE APIS Integration Demo — Live Energy Flow

![GAIFARE HYPHAE APIS Integration Demo](docs/screenshots/gaifare-demo.png)

### APIS Hardware Emulator (localhost:4390)

![APIS HW Emulator](docs/screenshots/apis-emulator.png)

---

## What This Demo Shows

GAIFARE visualizes live energy data from the APIS backend in real time:

- **Live Energy Flow Network** — animated flows between solar, wind, battery, home, and EV nodes
- **● APIS Live badge** — switches from simulation to live data when APIS emulator is running
- **System Planning Tool** — configure your energy system with AI-powered recommendations
- **AI Agent negotiations** — multi-agent autonomous energy trading decisions

---

## Architecture

```
APIS Emulator (localhost:4390)
  └── /get/log  →  battery RSoC, solar PVC power, home load per node
  └── /deals    →  active P2P energy trades (EV charging current)
         │
         ▼  (polled every 2s via CRA proxy)
GAIFARE React App (localhost:3000)
  └── useAPISData hook → maps live data to energy flow visualization
  └── Falls back to simulation when APIS is unreachable
```

**Key data mappings:**

| GAIFARE display | APIS field |
|---|---|
| Battery level % | `emu.rsoc` averaged across all nodes |
| Solar generation | `emu.pvc_charge_power` summed (W → kW) |
| Home consumption | `emu.ups_output_power` summed (W → kW) |
| EV charging | `deal.dealGridCurrentA × 350V` from active P2P deals |
| Grid export | `dcdc.meter.wg` when negative (W → kW) |

---

## Running Locally

### 1. Start the HYPHAE APIS Emulator

Requires Docker:

```bash
docker run -d \
  -p 4390:4390 \
  -p 4382:4382 \
  -p 8000:8000 \
  -p 27017:27017 \
  --name apis-dev \
  3akare/hyphaes-stable:latest tail -f /dev/null

docker exec apis-dev bash -c \
  "cd /APIS/apis-emulator && . venv/bin/activate && ./startEmul.py 4 &"
```

Emulator UI: [http://localhost:4390](http://localhost:4390)

### 2. Start GAIFARE

```bash
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000) — the header shows **● APIS Live** when connected.

### 3. Simulation Mode (no APIS required)

Without the APIS backend, GAIFARE automatically falls back to a built-in simulation. No configuration needed.

---

## Related Projects

- [GAIFARE](https://github.com/open-renewable-energy-systems/gaifare) — Generative AI For Autonomous Renewable Energy
- [HYPHAE APIS](https://github.com/hyphae/APIS) — Autonomous Power Interchange System
- [LF Energy ORES](https://github.com/orgs/open-renewable-energy-systems/repositories) — Open Renewable Energy Systems

---

## License

Apache License 2.0
