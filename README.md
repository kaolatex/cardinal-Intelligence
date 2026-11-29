# Raphael Intelligence — RC-1 Cognitive Architecture (Phase 2)

**Raphael Intelligence** คือโปรเจกต์ต้นแบบระบบปัญญาประดิษฐ์เชิงรู้คิด (Cognitive AI) ที่มีแกนกลางคือสถาปัตยกรรมสมอง **RC-1 (Raphael Core 1)** ซึ่งใน **Phase 2** ได้อัปเกรดเพิ่มโมดูล **`DSLSolver` (Dialectic Synthesis Loop)** เข้าไปใน Pipeline เพื่อกลั่นกรองความคิดใน Latent Space ขนาด 384 มิติด้วยการคานอำนาจระหว่าง **Proposer** และ **Arbiter** ก่อนส่งต่อความคิดที่ตกผลึกไปยัง `AICDaemon` (รองรับภาษาไทยและอังกฤษผ่าน `paraphrase-multilingual-MiniLM-L12-v2`)

---

## ภาพรวมสถาปัตยกรรม RC-1 (Phase 2 Pipeline)

วงจรการทำงานของสมอง RC-1 Phase 2 เดินตาม Pipeline:
**`PRG-Engine` → `PIM-Core` → `DSL-Solver` → `Response` → `AIC-Daemon`**

```mermaid
flowchart LR
    U["User Input (ข้อความผู้ใช้)"] --> E["SentenceTransformer<br/>paraphrase-multilingual-MiniLM-L12-v2<br/>(384-dim Embedding)"]
    E --> PRG["PRG-Engine<br/>Predictive Resonance Gate<br/>(Resonance % & Surprise 0.0-1.0)"]
    AIC_OUT["expectation_vector (384-d)<br/>จากรอบก่อนหน้า"] --> PRG
    PRG -- "surprise_entropy" --> PIM["PIM-Core<br/>Persistent Intent Manifold<br/>(Dynamic EMA Update)"]
    E -- "new_input_vec" --> PIM
    PIM -- "intent_manifold" --> DSL["DSL-Solver (nn.Module)<br/>Dialectic Synthesis Loop<br/>(Proposer ↔ Arbiter สูงสุด 8 รอบ)"]
    E -- "input_vec" --> DSL
    PRG -- "surprise_entropy" --> DSL
    DSL -- "final_thought_vec + logic_energy" --> RES["Response Generator<br/>(ตอบกลับตามระดับ Surprise)"]
    RES --> AIC["AIC-Daemon (nn.Module)<br/>Autonomous Idle Cortex<br/>(รันทันทีหลังจบการตอบ)"]
    PIM -- "intent_manifold" --> AIC
    DSL -- "final_thought_vec (last_state)" --> AIC
    AIC -- "สังเคราะห์ expectation_vector รอรับรอบถัดไป" --> AIC_OUT
```

### รายละเอียดโมดูลสมองทั้ง 4 ส่วน

1. **`PRGEngine` — Predictive Resonance Gate (`rc1/prg_engine.py`)**
   - เปรียบเทียบ `new_input_vec` กับ `expectation_vector` ที่ `AICDaemon` เตรียมไว้ล่วงหน้า
   - คำนวณ **`resonance_score` (`0% - 100%`)** และ **`surprise_entropy` (`0.0 - 1.0`)** เพื่อตรวจจับการเบี่ยงเบนออกนอกเป้าหมาย

2. **`PIMCore` — Persistent Intent Manifold (`rc1/pim_core.py`)**
   - เก็บ Tensor สถานะเป้าหมายหลัก `intent_manifold` ขนาด **384 มิติ** ค้างไว้ข้ามประโยคบน Unit Hypersphere
   - อัปเดตด้วยสูตร **Dynamic EMA** โดยลดค่า $\alpha_t$ ลงต่ำมาก (เข้าใกล้ `0.01`) เมื่อ `surprise_entropy` สูง เพื่อล็อกเป้าหมายหลักไม่ให้ถูกข้อความนอกเรื่องทำลาย:
     $$M_t = \text{Normalize}\big((1 - \alpha_t) M_{t-1} + \alpha_t x_t\big), \quad \alpha_t = \alpha_{\min} + (\alpha_{\text{base}} - \alpha_{\min})(1 - s_t)^{\gamma}$$

3. **`DSLSolver` — Dialectic Synthesis Loop (`rc1/dsl_solver.py`)** *(Phase 2)*
   - โมดูล PyTorch (`torch.nn.Module`) ที่ให้สองเครือข่ายประสาทเทียมคานอำนาจกันใน 384-d Latent Space สูงสุด 8 รอบ:
     - **`ProposerNetwork`**: รับ `input_vec`, `intent_manifold`, `prev_thought_vec`, และ `critique_vec` มาสังเคราะห์ `candidate_thought_vec` (Normalized 384-d)
     - **`ArbiterNetwork`**: ตรวจสอบความสอดคล้องของ `candidate_thought_vec` เทียบกับ `input_vec` และ `intent_manifold` ส่งออก **`logic_energy`** (`0.0–1.0` ผ่าน Sigmoid; ยิ่งต่ำยิ่งตกผลึก) และ **`critique_vec`** (384-d) เพื่อตีกลับให้ Proposer ปรับแก้ในรอบถัดไป
   - หยุดลูปทันทีเมื่อ `logic_energy < 0.15` (`CONVERGED`) หรือเมื่อค่า Energy ไม่ลดลงติดต่อกัน 2 รอบ (`PLATEAU`)
   - ส่ง `final_thought_vec` ที่ผ่านการกลั่นแล้วไปเป็น `last_state` ให้ `AICDaemon` แทนการใช้ raw input ตรงๆ

4. **`AICDaemon` — Autonomous Idle Cortex (`rc1/aic_daemon.py`)**
   - โมดูล PyTorch (`torch.nn.Module`) ที่รัน **ทันทีหลังจบการตอบกลับ** ในทุกรอบ นำ `intent_manifold` และ `final_thought_vec` มาสังเคราะห์ `expectation_vector` (384 มิติ) มารอรับประโยคถัดไปล่วงหน้า

---

## โครงสร้างโฟลเดอร์ (Project Structure)

```text
raphael-intelligence/
├── rc1/                        # แกนกลางสถาปัตยกรรมสมอง RC-1 (Phase 1 + Phase 2)
│   ├── __init__.py             # Export คลาสหลักของแพ็กเกจ rc1
│   ├── prg_engine.py           # PRGEngine: Predictive Resonance Gate
│   ├── pim_core.py             # PIMCore: Persistent Intent Manifold (Dynamic EMA)
│   ├── dsl_solver.py           # DSLSolver: Dialectic Synthesis Loop (Proposer & Arbiter)
│   ├── aic_daemon.py           # AICDaemon: Autonomous Idle Cortex (PyTorch nn.Module)
│   ├── train_dsl.py            # สคริปต์เทรน DSLSolver ด้วยข้อมูล Triplets ไทย-อังกฤษ
│   ├── main.py                 # Interactive Terminal CLI พร้อม Log จริงทุกรอบ
│   └── weights/
│       └── dsl_phase2.pt       # น้ำหนักโมเดล DSLSolver ที่เทรนเสร็จแล้ว
├── agents/                     # [Phase 3+] โมดูล Specialized Agents / Tool Executors
├── interface/                  # [Phase 3+] ส่วนเชื่อมต่อผู้ใช้ขั้นสูง (Web UI, API, Voice)
├── requirements.txt            # รายการแพ็กเกจ Python (torch, sentence-transformers)
└── README.md                   # เอกสารภาพรวมสถาปัตยกรรมและการใช้งาน
```

---

## การติดตั้ง เทรน และใช้งาน (Setup, Training & Usage)

### 1. ติดตั้งแพ็กเกจใน `.venv`

```powershell
cd d:\Workspace\raphael-intelligence
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

### 2. เทรนโมดูล DSL-Solver (สร้าง `rc1/weights/dsl_phase2.pt`)

```powershell
.\.venv\Scripts\python.exe rc1/train_dsl.py
```

### 3. รันหน้าต่าง Terminal CLI ของ RC-1

สามารถรันผ่าน Python ใน `.venv` ได้โดยตรง (ไม่ต้องกังวลเรื่อง PowerShell Execution Policy):

```powershell
.\.venv\Scripts\python.exe rc1/main.py
```

หรือหากเปิดใช้งาน `.venv` แล้ว (หรือรันด้วย Global Python ตัวสคริปต์จะสลับเข้า `.venv` ให้อัตโนมัติ):

```powershell
python rc1/main.py
```

### คำสั่งพิเศษในหน้าต่าง CLI

| คำสั่ง | การทำงาน |
| :--- | :--- |
| `/status` | แสดงสถานะปัจจุบันของสมอง RC-1 (เป้าหมายหลัก, สถานะ DSL-Solver, และ AIC Expectation) |
| `/reset` | ล้างค่า `PIM-Core`, สถิติรอบของ `DSL-Solver` และ `AIC-Daemon` เพื่อตั้งเป้าหมายหลักใหม่ |
| `/exit` หรือ `quit` | ออกจากโปรแกรม |
