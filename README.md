# Cardinal Intelligence — RC-1 (โปรเจกต์ทดลองด้าน AI)

โปรเจกต์ทดลองด้าน **AI & Dialogue Routing Prototype** ที่เชื่อมโมดูลคำนวณเวกเตอร์ด้วย Python/PyTorch (`384-d` embeddings) เข้ากับโมเดลภาษาไทยที่รันบนเครื่องผ่าน **Ollama (`OpenThaiGPT 1.5-7B`)** และเว็บอินเทอร์เฟซ Next.js 15 (`/cortex` แสดงผล 3D และ `/workspace` จัดการ Dataset บน Supabase)

> **สถานะโปรเจกต์:** เป็นงานทดลองเพื่อเรียนรู้สถาปัตยกรรม AI (Experimental Prototype) **ไม่ใช่ระบบ AGI ที่สมบูรณ์** โดยบางเฟสใน Roadmap ยังเป็นเพียงแนวคิดที่วางแผนไว้

---

## ภาพรวมการทำงาน (`RC-1` + `BROCA-BRIDGE`)

```mermaid
flowchart LR
    U["User Prompt"] --> E["MiniLM-L12-v2<br/>(384-d Embeddings)"]
    E --> PRG["PRGEngine<br/>(Cosine Similarity & Surprise)"]
    AIC_OUT["expectation_vector"] --> PRG
    PRG --> PIM["PIMCore<br/>(Dynamic EMA Vector)"]
    E --> PIM
    PIM --> DSL["DSLSolver<br/>(Proposer ↔ Arbiter <= 8 รอบ)"]
    E --> DSL
    DSL --> BROCA["BROCA-BRIDGE<br/>(OpenThaiGPT 1.5-7B ผ่าน Ollama SSE)"]
    DSL --> AIC["AICDaemon<br/>(Next-Turn Expectation)"]
    PIM --> AIC
    AIC --> AIC_OUT
```

### โมดูลที่มีโค้ดทดลองแล้ว (`rc1/`)

- **`PRGEngine` (`prg_engine.py`):** เทียบเวกเตอร์ข้อความใหม่กับเวกเตอร์ความคาดหวังด้วย Cosine Similarity เพื่อแยกเส้นทาง `FAST_PATH` / `DEEP_PATH`
- **`PIMCore` (`pim_core.py`):** คงค่าเวกเตอร์เจตนาหลัก (384 มิติ) ด้วย Dynamic EMA เพื่อไม่ให้หัวข้อหลุดกรอบง่ายเมื่อมีข้อความนอกเรื่อง
- **`DSLSolver` (`dsl_solver.py`):** ลูปกลั่นกรองแบบ Proposer ↔ Arbiter สูงสุด 8 รอบ (หยุดเมื่อ `logic_energy < 0.15`) ใช้ไฟล์น้ำหนัก `rc1/weights/dsl_phase2.pt`
- **`BROCA-BRIDGE` (`broca_client.py`, `api_server.py`):** FastAPI SSE Streaming เชื่อม PyTorch เข้ากับโมเดล `raphael-broca` บน Ollama (`OpenThaiGPT 1.5-7B Q4_K_M`)
- **`AICDaemon` (`aic_daemon.py`):** คำนวณเวกเตอร์ความคาดหวังสำหรับเทิร์นถัดไป

### สถานะแผนพัฒนา

| เฟส | ขอบเขตงาน | สถานะ |
| :--- | :--- | :--- |
| **Phase 1** | โมดูลคำนวณเวกเตอร์ (`PRG`, `PIM`, `AIC`) | มีต้นแบบแล้ว |
| **Phase 2** | ลูป `DSLSolver` + น้ำหนัก `dsl_phase2.pt` | มีต้นแบบแล้ว |
| **Phase 3** | FastAPI SSE Bridge + เว็บอินเทอร์เฟซ Next.js (`/`, `/cortex`, `/workspace`) | กำลังพัฒนา |
| **Phase 4–5** | โมเดลขนาดเล็ก (`Sage`) และระบบประเมินผลอัตโนมัติ | แนวคิดในอนาคต |

---

## วิธีรันทดลองบนเครื่อง (Windows)

```powershell
# 1. Python Backend
git clone https://github.com/kaolatex/cardinal-Intelligence.git
cd cardinal-Intelligence
Copy-Item .env.example .env
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn rc1.api_server:app --host 0.0.0.0 --port 8000

# 2. ตั้งค่า Ollama (วางไฟล์ .gguf ในโฟลเดอร์ models/ ก่อน)
powershell -ExecutionPolicy Bypass -File .\scripts\setup_ollama.ps1 -OllamaModelsDir "D:\OllamaModels"

# 3. เว็บอินเทอร์เฟซ Next.js
cd interface
Copy-Item .env.example .env.local
npm install
npm run dev
```

*(รันผ่าน Terminal CLI ได้ด้วย `.\.venv\Scripts\python.exe rc1/main.py` — คำสั่ง `/status`, `/reset`, `/exit`)*

---

## หมายเหตุการพัฒนา

พัฒนาเป็นโปรเจกต์ทดลองส่วนตัวร่วมกับ **AI-Assisted Development** เพื่อศึกษาการเชื่อมต่อ PyTorch, FastAPI, Local LLM (Ollama) และเว็บ 3D

<p align="center">พัฒนาโดย <a href="https://github.com/kaolatex">@kaolatex</a></p>
