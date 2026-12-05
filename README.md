# Cardinal Intelligence — RC-1 (Raphael Core 1)

**Cardinal Intelligence** คือแพลตฟอร์มปัญญาประดิษฐ์เชิงรู้คิด (Cognitive AI) ที่ขับเคลื่อนด้วยสถาปัตยกรรมสมองแกนกลาง **RC-1 (Raphael Core 1)** บนปริภูมิเวกเตอร์ 384 มิติ (`paraphrase-multilingual-MiniLM-L12-v2`) ผสานการตรวจจับความสอดคล้อง การล็อกเจตนาหลักด้วย Dynamic EMA การกลั่นกรองความคิดแบบ Proposer ↔ Arbiter และสมองส่วนภาษา **BROCA-BRIDGE 7B** (Fine-tuned **OpenThaiGPT 1.5-7B** ผ่าน Ollama) พร้อมกระดานสำรวจจิตสำนึก 3 มิติ **Spatial Cognitive Whiteboard** บน `/cortex`

> พัฒนาโดย **kaolatex with raphael 2026**

---

## ลำดับรุ่นโมเดลภายใต้ Cardinal (4 Model Tiers)

| Tier | รุ่นโมเดล | บทบาทและจุดเด่น | สถานะ |
| :--- | :--- | :--- | :--- |
| **Tier 01** | **Sage** *(Ultra-Light)* | เน้นความเร็วและการสื่อสารที่เป็นธรรมชาติ (เช่น `Sage 1.0`, `Sage 3.8`) | Planned (Phase 4 SLLM) |
| **Tier 02** | **Great Sage** *(Standard)* | คิดวิเคราะห์ลึกขึ้น มีเหตุผล และจัดโครงสร้างคำตอบเป็นระบบ | Standard Track |
| **Tier 03** | **Raphael** *(Advanced)* | วิเคราะห์ระดับสูงและเร็วมาก ขับเคลื่อนด้วยแกน **RC-1** + **BROCA-BRIDGE 7B** | **Active Core** |
| **Tier 04** | **Ciel** *(Flagship)* | ระดับสูงสุด มุ่งสู่ AGI และวงจรการเรียนรู้ด้วยตนเอง | Planned (Phase 5) |

---

## สถานะแผนพัฒนา (5-Phase Roadmap)

1. **Phase 1 — RC-1 Core: PRG, PIM, AIC** — `Completed (100%)`
   - `PRGEngine`, `PIMCore` (Dynamic EMA บน 384-d Unit Hypersphere), และ `AICDaemon`
2. **Phase 2 — DSL-Solver: Proposer ↔ Arbiter** — `Completed (100%)`
   - `DSLSolver` วงรอบวิภาษวิธี 8 รอบ (หยุดเมื่อ `logic_energy < 0.15`) พร้อมน้ำหนัก `rc1/weights/dsl_phase2.pt`
3. **Phase 3 — BROCA-BRIDGE 7B & Interface** — `In Progress (55%)`
   - FastAPI Cognitive Bridge (`rc1/api_server.py`) เชื่อม PyTorch RC-1 เข้ากับ Ollama `raphael-broca` (OpenThaiGPT 1.5-7B `Q4_K_M`) แบบ SSE Streaming
   - เว็บอินเทอร์เฟซ Next.js 15 (`interface/`): หน้า Portfolio หลัก (`/`), กระดาน 3D **Spatial Cognitive Whiteboard** (`/cortex`) และคลังจัดการ Dataset เชื่อม Supabase (`/workspace`)
4. **Phase 4 — SLLM Pipeline** — `Planned`
   - สายการผลิตโมเดลขนาดเล็ก (Distillation / QLoRA / GGUF) สำหรับรุ่น `Sage` และ `Great Sage`
5. **Phase 5 — Autonomous Self-Learning Loop** — `Planned`
   - วงจรประเมินและเรียนรู้ด้วยตนเองต่อเนื่องมุ่งสู่ระดับ `Ciel`

---

## ภาพรวมสถาปัตยกรรม RC-1 + BROCA-BRIDGE

```mermaid
flowchart LR
    U["User Prompt"] --> E["MiniLM-L12-v2<br/>(384-d Unit Hypersphere)"]
    E --> PRG["PRG-Engine<br/>Resonance % & Surprise Entropy"]
    AIC_OUT["expectation_vector (384-d)"] --> PRG
    PRG --> PIM["PIM-Core<br/>Dynamic EMA Intent Lock"]
    E --> PIM
    PIM --> DSL["DSL-Solver<br/>Proposer ↔ Arbiter (E < 0.15)"]
    E --> DSL
    DSL --> BROCA["BROCA-BRIDGE 7B<br/>OpenThaiGPT 1.5-7B (Ollama SSE)"]
    DSL --> AIC["AIC-Daemon<br/>Next-Turn Expectation"]
    PIM --> AIC
    AIC --> AIC_OUT
```

### รายละเอียดโมดูลสมองทั้ง 5 ส่วน

1. **`PRGEngine` (`rc1/prg_engine.py`)** — *Predictive Resonance Gate*
   - เปรียบเทียบเวกเตอร์อินพุต $x_t$ กับเวกเตอร์ความคาดหวัง $e_t$ (384 มิติ) ด้วย Cosine Similarity เพื่อคำนวณค่า Surprise Entropy และ Resonance:
     $$s_t = 1 - \text{clamp}\big(\cos(x_t, e_t),\, 0,\, 1\big), \quad \text{Resonance} = (1 - s_t) \times 100\%$$
   - แบ่งโหมดการทำงานเป็น `FAST_PATH` (ข้อมูลสอดคล้องความคาดหวัง) และ `DEEP_PATH` (เมื่อ $s_t$ สูงกว่า `gate_threshold` ต้องส่งให้ระบบวิภาษวิธีตรวจสอบเชิงลึก)

2. **`PIMCore` (`rc1/pim_core.py`)** — *Persistent Intent Manifold*
   - รักษาเวกเตอร์เจตนาหลัก $M_t \in S^{383}$ บน 384-d Unit Hypersphere ด้วย Dynamic EMA ที่ปรับอัตราการเรียนรู้ตามระดับความประหลาดใจ (Intent Lock):
     $$M_t = \text{Normalize}\big((1 - \alpha_t) M_{t-1} + \alpha_t x_t\big), \quad \alpha_t = \alpha_{\min} + (\alpha_{\text{base}} - \alpha_{\min})(1 - s_t)^{\gamma}$$
   - เมื่อผู้ใช้ออกนอกเรื่อง ($s_t$ สูง) ค่า $\alpha_t$ จะลดลงเข้าใกล้ $\alpha_{\min}$ ทำให้เจตนาหลักไม่แกว่งหรือถูกเบี่ยงเบน (`LOCKED` vs `UPDATING`)

3. **`DSLSolver` (`rc1/dsl_solver.py`)** — *Dialectical Self-Correction Loop*
   - ระบบกลั่นกรองความคิดแบบ `ProposerNetwork` ↔ `ArbiterNetwork` สูงสุด 8 รอบ (`max_dsl_iterations`) ใช้น้ำหนัก `rc1/weights/dsl_phase2.pt`
   - คำนวณพลังงานความขัดแย้งเชิงตรรกะ (`logic_energy`) ในแต่ละรอบ และหยุดเมื่อ `logic_energy < 0.15` (`CONVERGED`) หรือค่าพลังงานนิ่งต่อเนื่อง 2 รอบ (`PLATEAU`)

4. **`BROCA-BRIDGE 7B` (`rc1/broca_client.py`, `rc1/api_server.py`)** — *Language Generation Cortex*
   - เชื่อมแกนสมอง PyTorch RC-1 เข้ากับโมเดลภาษาไทยที่ผ่านการ Fine-tune (`openthaigpt/openthaigpt1.5-7b-instruct` รูปแบบ `Q4_K_M` GGUF ผ่าน Ollama รุ่น `raphael-broca`)
   - ให้บริการผ่าน FastAPI SSE Streaming (`/api/cortex/stream`) พร้อม Live Parameter Tuners (`gate_threshold`, `max_dsl_iterations`, `surprise_lock_threshold`) สำหรับปรับจูนแบบเรียลไทม์จากหน้า `/cortex`

5. **`AICDaemon` (`rc1/aic_daemon.py`)** — *Autonomous Idle Cortex*
   - ทำงานหลังจบแต่ละเทิร์นเพื่อสังเคราะห์เวกเตอร์ความคาดหวังสำหรับเทิร์นถัดไป `expectation_vector` ($e_{t+1}$, 384 มิติ) จากสถานะของ `PIMCore` และผลลัพธ์ของ `DSLSolver` แล้วส่งย้อนกลับเข้า `PRGEngine`

---

## โครงสร้างโปรเจกต์ (Project Structure)

```text
raphael-intelligence/
├── rc1/                                # แกนสมอง RC-1 (PyTorch) & FastAPI Bridges
│   ├── prg_engine.py                   # PRGEngine: Predictive Resonance Gate
│   ├── pim_core.py                     # PIMCore: Persistent Intent Manifold (Dynamic EMA)
│   ├── dsl_solver.py                   # DSLSolver: Proposer <-> Arbiter (Phase 2)
│   ├── aic_daemon.py                   # AICDaemon: Autonomous Idle Cortex
│   ├── main.py                         # Interactive Terminal CLI
│   ├── train_dsl.py                    # สคริปต์เทรน DSL-Solver (TH/EN)
│   ├── broca_client.py                 # Async Ollama Client (/api/chat, /api/tags)
│   ├── server.py                       # FastAPI Chat + RC-1 Telemetry Server
│   ├── api_server.py                   # FastAPI Cognitive Bridge สำหรับ /cortex
│   └── weights/dsl_phase2.pt           # น้ำหนักโมเดล DSL-Solver Phase 2
├── models/
│   └── Modelfile.raphael               # Ollama Modelfile (วางไฟล์ .gguf ในโฟลเดอร์นี้)
├── scripts/
│   ├── setup_ollama.ps1                # สคริปต์ตั้งค่า Ollama & OLLAMA_MODELS (Windows)
│   └── test_broca.py                   # สคริปต์ทดสอบสตรีมภาษาไทยในเทอร์มินัล
├── interface/                          # Next.js 15 + TypeScript + Tailwind + Three.js + ECharts
│   ├── .env.example                    # ตัวอย่าง Environment Variables (Supabase, PIN, RC1 URL)
│   └── src/
│       ├── app/page.tsx                # หน้าหลัก Cardinal Intelligence (EN / TH)
│       ├── app/cortex/page.tsx         # Unified 3D Spatial Cognitive Whiteboard
│       ├── app/workspace/page.tsx      # kaolatex's Workspace (PIN + Supabase Dataset Feeder)
│       └── components/cortex/          # SpatialWhiteboard3D, DeepDiveDrawer, PacketInspector
├── supabase/migrations/                # SQL Migration + RLS สำหรับ public.raphael_datasets
├── .env.example                        # ตัวอย่าง Environment Variables ฝั่ง Python Backend
└── requirements.txt                    # รายการแพ็กเกจ Python
```

---

## การติดตั้งและรันใช้งาน (Local Setup)

### 1. ตั้งค่า Python Backend & RC-1 FastAPI Bridge

```powershell
cd d:\Workspace\raphael-intelligence
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

รัน RC-1 Cognitive Bridge บนพอร์ต `8000`:

```powershell
.\.venv\Scripts\python.exe -m uvicorn rc1.api_server:app --host 0.0.0.0 --port 8000
```

*(หากต้องการรันเฉพาะ Terminal CLI ใช้ `.\.venv\Scripts\python.exe rc1/main.py`)*

#### คำสั่งพิเศษในโหมด Terminal CLI (`rc1/main.py`)

| คำสั่ง | ความหมายและการทำงาน |
| :--- | :--- |
| `/status` | แสดงสถานะเวกเตอร์ล่าสุดของ `PIMCore`, `AICDaemon` และจำนวนเทิร์น |
| `/reset` | ล้างสถานะความจำของ `PIMCore` และ `AICDaemon` เพื่อเริ่มบทสนทนาใหม่ |
| `/exit` | ออกจากโปรแกรม |

### 2. เชื่อมต่อ BROCA-BRIDGE 7B ผ่าน Ollama (Windows)

1. ติดตั้ง Ollama แล้ววางไฟล์ GGUF ที่ `models\raphael-broca-openthaigpt-7b-q4_k_m.gguf`
2. รันสคริปต์สร้างโมเดล `raphael-broca` (แนะนำย้ายที่เก็บโมเดลไปไดรฟ์ D เพื่อประหยัดพื้นที่ไดรฟ์ C):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup_ollama.ps1 -OllamaModelsDir "D:\OllamaModels"
```

3. ทดสอบสตรีมภาษาไทยในเทอร์มินัล:

```powershell
.\.venv\Scripts\python.exe scripts\test_broca.py
```

### 3. รันเว็บอินเทอร์เฟซ Next.js (`interface/`)

```powershell
cd d:\Workspace\raphael-intelligence\interface
Copy-Item .env.example .env.local
npm.cmd install
npm.cmd run dev
```

เปิดใช้งานได้ที่:
- **Main Portal:** `http://localhost:3000`
- **Spatial Cognitive Whiteboard:** `http://localhost:3000/cortex`
- **Dataset Feeder:** `http://localhost:3000/workspace`
