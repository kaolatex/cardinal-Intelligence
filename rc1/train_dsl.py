"""Training script for RC-1 Phase 2 DSLSolver (Proposer + Arbiter).

Generates a bilingual Thai & English triplet dataset:
    (core_goal, aligned_followup, off_topic_or_contradictory)
encodes all sentences into 384-d embeddings with `paraphrase-multilingual-MiniLM-L12-v2`,
trains the ArbiterNetwork and ProposerNetwork in two stages, and saves weights to:
    rc1/weights/dsl_phase2.pt
"""

from __future__ import annotations

import os
import random
import subprocess
import sys
from pathlib import Path
from typing import List, Tuple

_PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))

try:
    import torch
    import torch.nn.functional as F
    from sentence_transformers import SentenceTransformer
except ModuleNotFoundError:
    _venv_py = (
        _PROJECT_ROOT / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    )
    if _venv_py.exists() and Path(sys.executable).resolve() != _venv_py.resolve():
        raise SystemExit(
            subprocess.call([str(_venv_py), str(Path(__file__).resolve()), *sys.argv[1:]])
        )
    raise

from rc1.dsl_solver import DEFAULT_WEIGHTS_PATH, DSLSolver

MODEL_NAME = "paraphrase-multilingual-MiniLM-L12-v2"

# (core_goal, aligned_followup, off_topic_or_contradictory)
BILINGUAL_TRIPLETS: List[Tuple[str, str, str]] = [
    # --- Thai Triplets ---
    (
        "วางแผนพัฒนาแอปจัดการการเงินส่วนบุคคลด้วย Python",
        "ควรออกแบบตารางฐานข้อมูลบันทึกรายรับรายจ่ายในแอปการเงินอย่างไรดี",
        "วันนี้มื้อเที่ยงกินข้าวผัดกะเพราหมูกรอบไข่ดาวอร่อยมาก",
    ),
    (
        "ออกแบบระบบเทรดหุ้นอัตโนมัติด้วย Machine Learning",
        "เราควรเลือกอินดิเคเตอร์ทางเทคนิคและจัดการความเสี่ยงพอร์ตลงทุนยังไง",
        "พรุ่งนี้ฝนจะตกหนักไหม อยากออกไปปั่นจักรยานที่สวนสาธารณะ",
    ),
    (
        "พัฒนาแชทบอทตอบคำถามลูกค้าสำหรับร้านค้าออนไลน์",
        "ควรเชื่อมต่อฐานข้อมูลสินค้าและระบบแจ้งสถานะการจัดส่งเข้ากับแชทบอทยังไง",
        "แมวที่บ้านชอบนอนกลางวันบนโซฟาและไม่ยอมกินอาหารเม็ด",
    ),
    (
        "สร้างเว็บไซต์ขายคอร์สเรียนออนไลน์ด้วย React และ Node.js",
        "ระบบชำระเงินและสิทธิ์การเข้าถึงวิดีโอคอร์สควรออกแบบ API ยังไง",
        "สูตรทำต้มยำกุ้งน้ำข้นใส่เห็ดฟางต้องใส่นมสดตอนไหน",
    ),
    (
        "วางแผนลดน้ำหนักและออกกำลังกายเพื่อสุขภาพใน 3 เดือน",
        "ควรจัดตารางคาร์ดิโอควบคู่กับเวทเทรนนิ่งและคุมแคลอรี่ยังไงดี",
        "การติดตั้งไดรเวอร์การ์ดจอบน Linux ต้องแก้คอนฟิกเคอร์เนลตรงไหน",
    ),
    (
        "เตรียมตัวสอบใบรับรอง Cloud Architect ของ AWS",
        "หัวข้อด้าน VPC Networking และ IAM Security มีจุดไหนที่ออกสอบบ่อย",
        "หนังไซไฟเรื่องใหม่ที่เข้าโรงสัปดาห์นี้เอฟเฟกต์อลังการมาก",
    ),
    (
        "ออกแบบสถาปัตยกรรมสมองกล AI ที่จำเป้าหมายหลักได้ต่อเนื่อง",
        "การใช้เวกเตอร์สถานะความตั้งใจและกลไกตรวจจับความประหลาดใจช่วยคุมบริบทอย่างไร",
        "ราคาตั๋วเครื่องบินไปเที่ยวญี่ปุ่นช่วงฤดูใบไม้เปลี่ยนสีแพงขึ้นมาก",
    ),
    (
        "วิเคราะห์ข้อมูลยอดขายรายเดือนเพื่อเพิ่มกำไรร้านกาแฟ",
        "ควรดูช่วงเวลาขายดีและเมนูที่มีอัตรากำไรสูงสุดเพื่อจัดโปรโมชัน",
        "วิธีซ่อมเครื่องซักผ้าฝาหน้าที่มีเสียงดังเวลาปั่นหมาด",
    ),
    (
        "เขียนระบบหลังบ้านจัดการคลังสินค้าและสต็อกอัตโนมัติ",
        "ควรแจ้งเตือนเมื่อสินค้าคงเหลือต่ำกว่าจุดสั่งซื้อซ้ำยังไงดี",
        "คืนนี้ทีมฟุตบอลพรีเมียร์ลีกคู่ไหนน่าดูบ้าง",
    ),
    (
        "ฝึกภาษาอังกฤษเพื่อใช้สื่อสารในการทำงานสายเทคโนโลยี",
        "ควรฝึกเขียนอีเมลทางเทคนิคและพรีเซนต์งานโปรเจกต์เป็นภาษาอังกฤษอย่างไร",
        "วิธีปลูกต้นทุเรียนหมอนทองในดินร่วนปนทรายให้ได้ผลดก",
    ),
    (
        "สร้างเกม 2D แนวผจญภัยด้วย Unity และ C#",
        "ควรออกแบบระบบควบคุมตัวละครและการชนของวัตถุในฉากยังไง",
        "ประวัติศาสตร์อาณาจักรโรมันโบราณยุคจักรพรรดิออกัสตัส",
    ),
    (
        "วางแผนการตลาดดิจิทัลสำหรับเปิดตัวแบรนด์สกินแคร์ใหม่",
        "ควรเลือกอินฟลูเอนเซอร์และยิงโฆษณาบนแพลตฟอร์มไหนให้คุ้มงบที่สุด",
        "อัลกอริทึม QuickSort มีความซับซ้อนเชิงเวลาในกรณีแย่ที่สุดเท่าไหร่",
    ),
    (
        "สร้างระบบตรวจจับภาพด้วย Deep Learning และ PyTorch",
        "ควรเตรียมชุดข้อมูลติดป้ายกำกับและทำ Data Augmentation แบบไหนดี",
        "วันนี้รถติดหนักมากบนทางด่วนตอนเย็นกลับบ้านช้าไปชั่วโมงกว่า",
    ),
    (
        "วางแผนเก็บเงินดาวน์บ้านภายใน 2 ปีข้างหน้า",
        "ควรแบ่งสัดส่วนเงินออมรายเดือนไปลงกองทุนความเสี่ยงต่ำกี่เปอร์เซ็นต์",
        "รีวิวคีย์บอร์ดแมคคานิคอลสวิตช์สีแดงเสียงเงียบพิมพ์สนุก",
    ),
    (
        "ปรับปรุงประสิทธิภาพฐานข้อมูล PostgreSQL ที่คิวรีช้าลง",
        "ควรสร้างดัชนี Index แบบไหนและอ่านค่า EXPLAIN ANALYZE ยังไง",
        "แนะนำเพลงแจ๊สฟังสบายๆ สำหรับเปิดตอนฝนตกหน่อย",
    ),
    (
        "จัดทริปท่องเที่ยวเชียงใหม่ 4 วัน 3 คืนสำหรับครอบครัว",
        "ควรเลือกที่พักใกล้ย่านนิมมานและวางเส้นทางขึ้นดอยสุเทพวันไหนดี",
        "โครงสร้างโมเลกุลของกรดอะมิโนและการสังเคราะห์โปรตีนในเซลล์",
    ),
    (
        "พัฒนาแอปบันทึกตารางอ่านหนังสือสำหรับนักศึกษา",
        "ควรเพิ่มระบบแจ้งเตือนทบทวนบทเรียนและตัวจับเวลาโฟกัสแบบ Pomodoro",
        "น้ำทะเลมีรสเค็มเพราะแร่ธาตุที่ไหลลงมาจากแผ่นดินสะสมยาวนาน",
    ),
    (
        "ออกแบบระบบยืนยันตัวตนที่ปลอดภัยสำหรับเว็บแอปพลิเคชัน",
        "การใช้ JWT ควบคู่กับ Refresh Token และการป้องกัน CSRF ควรทำยังไง",
        "สูตรทำขนมเค้กช็อกโกแลตหน้านิ่มแบบไม่ใช้เตาอบ",
    ),
    (
        "เรียนรู้การลงทุนในกองทุนดัชนีระยะยาวแบบ DCA",
        "ควรกระจายความเสี่ยงระหว่างกองทุนหุ้นต่างประเทศและตราสารหนี้อย่างไร",
        "การแข่งรถสูตรหนึ่งสนามโมนาโกมีโค้งที่อันตรายที่สุดตรงไหน",
    ),
    (
        "สร้างระบบสรุปรายงานการประชุมอัตโนมัติจากไฟล์เสียง",
        "ควรใช้โมเดลถอดเสียงภาษาไทยตัวไหนก่อนส่งต่อให้โมเดลสรุปประเด็น",
        "วิธีเลือกซื้อรองเท้าวิ่งสำหรับคนเท้าแบนไม่ให้เจ็บเข่า",
    ),
    (
        "วางแผนเปิดร้านเบเกอรี่โฮมเมดขายออนไลน์",
        "ควรคำนวณต้นทุนวัตถุดิบและเลือกบรรจุภัณฑ์ส่งขนส่งเย็นยังไงไม่ให้เค้กเสีย",
        "ทฤษฎีสัมพัทธภาพทั่วไปของไอน์สไตน์อธิบายแรงโน้มถ่วงอย่างไร",
    ),
    (
        "ออกแบบแดชบอร์ดติดตามตัวชี้วัดธุรกิจแบบเรียลไทม์",
        "ควรเลือกแสดงกราฟยอดขาย อัตราการเติบโต และจำนวนผู้ใช้งานรายวันอย่างไร",
        "สุนัขพันธุ์โกลเด้นรีทรีฟเวอร์ต้องอาบน้ำบ่อยแค่ไหนต่อเดือน",
    ),
    (
        "พัฒนาสคริปต์อัตโนมัติสำหรับสำรองข้อมูลเซิร์ฟเวอร์ทุกคืน",
        "ควรบีบอัดไฟล์และอัปโหลดขึ้น Cloud Storage พร้อมแจ้งเตือนเมื่อล้มเหลว",
        "ดอกซากุระที่โตเกียวจะบานเต็มที่ช่วงปลายเดือนมีนาคม",
    ),
    (
        "เขียนแผนธุรกิจเพื่อขอทุนเริ่มต้นสำหรับสตาร์ทอัพสายการศึกษา",
        "ควรอธิบายขนาดตลาด โมเดลรายได้ และแผนการเติบโตใน Pitch Deck ยังไง",
        "วิธีเปลี่ยนยางอะไหล่รถยนต์เมื่อยางแตกกลางทาง",
    ),
    (
        "สร้างระบบแนะนำภาพยนตร์ตามพฤติกรรมการดูของผู้ใช้",
        "การใช้ Collaborative Filtering ร่วมกับ Embedding ความหมายช่วยเพิ่มความแม่นยำยังไง",
        "วันหยุดยาวนี้จะไปเดินป่ากางเต็นท์ที่อุทยานแห่งชาติเขาใหญ่",
    ),
    (
        "ปรับโครงสร้างโค้ด Python ขนาดใหญ่ให้อ่านง่ายและทดสอบได้",
        "ควรแยกโมดูลตามหน้าที่และเขียน Unit Test ด้วย pytest อย่างไรดี",
        "เมนูส้มตำปูปลาร้ากับไก่ย่างเขาสวนกวางเข้ากันที่สุดเลย",
    ),
    (
        "วางแผนควบคุมงบประมาณและตารางเวลาในการรีโนเวทบ้าน",
        "ควรแบ่งงวดจ่ายผู้รับเหมาและกันงบสำรองฉุกเฉินไว้กี่เปอร์เซ็นต์",
        "วิธีตั้งสายกีตาร์โปร่งให้ตรงคีย์มาตรฐานด้วยแอปมือถือ",
    ),
    (
        "สร้างระบบแจ้งเตือนราคาคริปโตและหุ้นผ่าน LINE หรือ Telegram",
        "ควรดึงราคาจาก API ทุกกี่นาทีและตั้งเงื่อนไขแจ้งเตือนเมื่อทะลุแนวต้านยังไง",
        "สารคดีสัตว์โลกใต้ทะเลลึกพบปลาเรืองแสงสายพันธุ์ใหม่",
    ),
    (
        "ฝึกการนอนหลับให้มีคุณภาพและลดความเครียดจากการทำงาน",
        "ควรปรับเวลานอนให้คงที่และงดหน้าจอมือถือก่อนเข้านอนกี่ชั่วโมง",
        "การตั้งค่า Docker Compose สำหรับรัน Redis และ Nginx พร้อมกัน",
    ),
    (
        "พัฒนาเว็บพอร์ตโฟลิโอสำหรับสมัครงานตำแหน่ง Software Engineer",
        "ควรคัดเลือกโปรเจกต์เด่นและอธิบายสถาปัตยกรรมระบบที่เคยทำยังไงให้ดึงดูด",
        "วันนี้ตลาดนัดกลางคืนมีของกินอร่อยๆ และเสื้อผ้าลดราคาเยอะมาก",
    ),
    # --- English Triplets ---
    (
        "Build a personal finance tracker application using Python",
        "How should I structure the SQLite schema for income and expense categories?",
        "I made spicy basil fried rice with a crispy fried egg for lunch today.",
    ),
    (
        "Design a real-time stock trading risk management engine",
        "What position sizing formulas and stop-loss rules work best for volatile markets?",
        "The weather forecast predicts heavy thunderstorms over the beach this weekend.",
    ),
    (
        "Develop a cognitive AI architecture with persistent goal memory",
        "How does cosine resonance detect semantic drift from the locked intent manifold?",
        "My cat loves sleeping on the keyboard whenever I try to watch movies.",
    ),
    (
        "Optimize slow PostgreSQL analytics queries in production",
        "Which composite B-tree indexes should I add after checking EXPLAIN ANALYZE?",
        "Baking homemade sourdough bread requires feeding the starter every morning.",
    ),
    (
        "Prepare a 12-week marathon training and nutrition plan",
        "How should I balance weekly long runs, recovery days, and carbohydrate intake?",
        "Configuring Kubernetes ingress controllers with TLS certificates on AWS.",
    ),
    (
        "Create a customer support RAG chatbot using vector search",
        "What chunk size and embedding model yield the highest retrieval accuracy?",
        "The championship football match ended in a dramatic penalty shootout.",
    ),
    (
        "Launch an e-commerce platform with Next.js and Stripe",
        "How do I securely handle Stripe webhooks to confirm order fulfillment?",
        "Ancient Egyptian pyramids were built as monumental tombs for pharaohs.",
    ),
    (
        "Improve cybersecurity posture for a cloud SaaS backend",
        "Should we enforce MFA, short-lived JWTs, and automated secret rotation?",
        "Planting tomatoes in raised garden beds needs full sunlight every day.",
    ),
    (
        "Train an image classification CNN with PyTorch",
        "Which learning rate scheduler and data augmentations prevent overfitting?",
        "Planning a scenic train journey through the Swiss Alps in autumn.",
    ),
    (
        "Build an automated CI/CD pipeline with GitHub Actions",
        "How can we cache Python dependencies and run unit tests before deployment?",
        "Jazz saxophone improvisation relies heavily on chord tone targeting.",
    ),
    (
        "Plan a long-term passive index fund investment strategy",
        "How often should I rebalance between equity ETFs and government bonds?",
        "Replacing worn brake pads on a mountain bike takes twenty minutes.",
    ),
    (
        "Design a distributed task queue for background video processing",
        "How should workers handle retries, dead-letter queues, and progress updates?",
        "Chocolate lava cake tastes best when served warm with vanilla ice cream.",
    ),
    (
        "Build a multilingual Thai-English speech transcription pipeline",
        "Which Whisper model variant balances transcription speed and Thai accuracy?",
        "Deep ocean trenches host bioluminescent creatures under extreme pressure.",
    ),
    (
        "Refactor a monolithic API into clean modular microservices",
        "How should we define service boundaries and shared contract schemas?",
        "Golden retriever puppies require gentle obedience training and daily walks.",
    ),
    (
        "Create an interactive data visualization dashboard for sales KPIs",
        "Which chart types best highlight monthly recurring revenue and churn trends?",
        "The new sci-fi space exploration movie broke box office records.",
    ),
    (
        "Write a technical book on neural network optimization methods",
        "How should I structure chapters covering SGD, AdamW, and learning rate warmup?",
        "Choosing the right acoustic guitar strings changes brightness and sustain.",
    ),
    (
        "Automate nightly database backups and disaster recovery drills",
        "How can we encrypt snapshots and verify restore integrity automatically?",
        "Cherry blossoms in Kyoto usually reach peak bloom in early April.",
    ),
    (
        "Design an accessible mobile UI for an online learning app",
        "What color contrast ratios and touch target sizes improve readability?",
        "Formula One pit crews can change all four tires in under two seconds.",
    ),
    (
        "Develop a smart warehouse inventory forecasting system",
        "How can time-series models predict seasonal demand spikes for SKUs?",
        "Brewing pour-over specialty coffee highlights floral and citrus tasting notes.",
    ),
    (
        "Build a deterministic physics engine for a 2D platformer game",
        "How should fixed-timestep integration resolve tilemap collisions smoothly?",
        "Studying Roman architectural arches and aqueduct engineering techniques.",
    ),
]


def _configure_console_utf8() -> None:
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if callable(reconfigure):
            try:
                reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def _select_device() -> torch.device:
    if torch.cuda.is_available():
        try:
            probe = torch.zeros(1, device="cuda")
            _ = (probe + 1.0).item()
            return torch.device("cuda")
        except Exception:
            pass
    return torch.device("cpu")


def encode_triplets(
    encoder: SentenceTransformer,
    triplets: List[Tuple[str, str, str]],
    device: torch.device,
) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
    """Encode triplets into normalized 384-d tensors (N, 384)."""
    goals = [t[0] for t in triplets]
    aligned = [t[1] for t in triplets]
    offtopic = [t[2] for t in triplets]

    g_vec = encoder.encode(
        goals, convert_to_tensor=True, normalize_embeddings=True, show_progress_bar=False
    )
    a_vec = encoder.encode(
        aligned, convert_to_tensor=True, normalize_embeddings=True, show_progress_bar=False
    )
    o_vec = encoder.encode(
        offtopic, convert_to_tensor=True, normalize_embeddings=True, show_progress_bar=False
    )

    return (
        g_vec.detach().to(device=device, dtype=torch.float32).clone(),
        a_vec.detach().to(device=device, dtype=torch.float32).clone(),
        o_vec.detach().to(device=device, dtype=torch.float32).clone(),
    )


def build_arbiter_dataset(
    g_vec: torch.Tensor,
    a_vec: torch.Tensor,
    o_vec: torch.Tensor,
) -> Tuple[torch.Tensor, torch.Tensor, torch.Tensor, torch.Tensor]:
    """Construct balanced training samples for ArbiterNetwork across 4 regimes.

    Regimes:
      1. Crystallized aligned thoughts (cand near synthesis of aligned input & intent)
         -> target logic_energy in [0.03, 0.11]  (< 0.15)
      2. Unrefined / partially refined aligned thoughts (cand at raw input or early step)
         -> target logic_energy in [0.22, 0.55]  (gives Proposer clear refinement gradient!)
      3. Off-topic / contradictory inputs (whether cand is raw input, midpoint, or intent)
         -> target logic_energy in [0.78, 0.96]  (> 0.75)
      4. Random / hallucinated off-manifold candidates on aligned pairs
         -> target logic_energy in [0.85, 0.97]
    """
    n = g_vec.shape[0]
    device = g_vec.device

    cands, inps, intents, targets = [], [], [], []

    # 1. Crystallized aligned synthesis (deep dialectic equilibrium -> energy < 0.15)
    for w_intent, target_val in ((0.72, 0.09), (0.85, 0.06), (0.94, 0.05)):
        cand = F.normalize(w_intent * g_vec + (1.0 - w_intent) * a_vec, p=2, dim=-1)
        cands.append(cand)
        inps.append(a_vec)
        intents.append(g_vec)
        targets.append(torch.full((n,), target_val, device=device))

    # 1b. Cold-start / near-identical aligned turn (cand == inp == intent)
    cands.append(g_vec)
    inps.append(g_vec)
    intents.append(g_vec)
    targets.append(torch.full((n,), 0.04, device=device))

    # 2. Unrefined / intermediate aligned thoughts -> smooth multi-step energy slope!
    #    Raw input (w=0.0) -> Step 1 (w=0.22) -> Step 2 (w=0.42) -> Step 3 (w=0.58)
    cos_ai = (a_vec * g_vec).sum(dim=-1).clamp(0.0, 1.0)
    for w_intent, base_t in ((0.0, 0.68), (0.22, 0.50), (0.42, 0.34), (0.58, 0.20)):
        cand = F.normalize(w_intent * g_vec + (1.0 - w_intent) * a_vec, p=2, dim=-1)
        # If raw input is already very close to goal (cos -> 1), energy scales down smoothly
        scaled_t = (base_t * (1.0 - 0.55 * cos_ai)).clamp(0.08, 0.72)
        cands.append(cand)
        inps.append(a_vec)
        intents.append(g_vec)
        targets.append(scaled_t)

    # 3. Off-topic / contradictory inputs:
    #    Use explicit off-topic triplets + exact orthogonal negatives (cos = 0)
    rand_dir = torch.randn_like(g_vec)
    ortho_neg = rand_dir - (rand_dir * g_vec).sum(dim=-1, keepdim=True) * g_vec
    ortho_neg = F.normalize(ortho_neg, p=2, dim=-1)
    neg_inputs = [o_vec, ortho_neg]
    for neg_inp in neg_inputs:
        # 3a. Candidate = raw off-topic input -> very high energy (~0.96)
        cands.append(neg_inp)
        inps.append(neg_inp)
        intents.append(g_vec)
        targets.append(torch.full((n,), 0.96, device=device))

        # 3b. Candidate = midpoint attempt -> still high conflict (~0.89)
        mid = F.normalize(0.5 * g_vec + 0.5 * neg_inp, p=2, dim=-1)
        cands.append(mid)
        inps.append(neg_inp)
        intents.append(g_vec)
        targets.append(torch.full((n,), 0.89, device=device))

        # 3c. Candidate = pulled toward intent -> still high irreducible conflict (~0.85)
        pulled = F.normalize(0.85 * g_vec + 0.15 * neg_inp, p=2, dim=-1)
        cands.append(pulled)
        inps.append(neg_inp)
        intents.append(g_vec)
        targets.append(torch.full((n,), 0.85, device=device))

        # 3d. Candidate == intent while input contradicts intent -> still > 0.78 (~0.82)
        cands.append(g_vec)
        inps.append(neg_inp)
        intents.append(g_vec)
        targets.append(torch.full((n,), 0.82, device=device))

    # 4. Off-manifold / unrelated candidate on an otherwise aligned pair -> high energy (~0.92)
    cands.append(o_vec)
    inps.append(a_vec)
    intents.append(g_vec)
    targets.append(torch.full((n,), 0.92, device=device))

    return (
        torch.cat(cands, dim=0),
        torch.cat(inps, dim=0),
        torch.cat(intents, dim=0),
        torch.cat(targets, dim=0),
    )


def train_dsl_solver(
    epochs_arbiter: int = 240,
    epochs_proposer: int = 180,
    unroll_steps: int = 5,
    seed: int = 42,
    save_path: Path = DEFAULT_WEIGHTS_PATH,
) -> dict:
    """Train ArbiterNetwork and ProposerNetwork and save checkpoint."""
    _configure_console_utf8()
    random.seed(seed)
    torch.manual_seed(seed)

    device = _select_device()
    print(f"[Train-DSL] Device: {device} | Triplets: {len(BILINGUAL_TRIPLETS)}")
    print(f"[Train-DSL] Loading encoder: {MODEL_NAME} ...")
    encoder = SentenceTransformer(MODEL_NAME, device=str(device))

    # Deterministic 85/15 train/val split
    indices = list(range(len(BILINGUAL_TRIPLETS)))
    random.shuffle(indices)
    split = int(len(indices) * 0.85)
    train_triplets = [BILINGUAL_TRIPLETS[i] for i in indices[:split]]
    val_triplets = [BILINGUAL_TRIPLETS[i] for i in indices[split:]]

    g_tr, a_tr, o_tr = encode_triplets(encoder, train_triplets, device)
    g_va, a_va, o_va = encode_triplets(encoder, val_triplets, device)

    solver = DSLSolver(embedding_dim=384, device=device)

    # ------------------------------------------------------------------
    # Stage 1: Train ArbiterNetwork
    # ------------------------------------------------------------------
    print("\n[Stage 1] Training ArbiterNetwork (Energy Calibration & Critique) ...")
    c_tr, i_tr, m_tr, y_tr = build_arbiter_dataset(g_tr, a_tr, o_tr)
    c_va, i_va, m_va, y_va = build_arbiter_dataset(g_va, a_va, o_va)

    opt_arb = torch.optim.AdamW(
        [
            {"params": solver.arbiter.geo_energy_net.parameters(), "lr": 8e-3, "weight_decay": 1e-4},
            {"params": solver.arbiter.critique_balance.parameters(), "lr": 5e-3, "weight_decay": 1e-4},
            {"params": solver.arbiter.semantic_encoder.parameters(), "lr": 2e-3, "weight_decay": 2e-2},
            {"params": solver.arbiter.sem_energy_head.parameters(), "lr": 2e-3, "weight_decay": 2e-2},
            {"params": solver.arbiter.critique_head.parameters(), "lr": 2e-3, "weight_decay": 2e-2},
        ]
    )
    sched_arb = torch.optim.lr_scheduler.CosineAnnealingLR(
        opt_arb, T_max=epochs_arbiter, eta_min=1e-4
    )

    for epoch in range(1, epochs_arbiter + 1):
        solver.arbiter.train()
        opt_arb.zero_grad()

        # Mild Gaussian noise augmentation (norm ~ 0.10 in 384-d) for smooth boundaries
        noise_scale = 0.005
        c_noisy = F.normalize(c_tr + noise_scale * torch.randn_like(c_tr), p=2, dim=-1)
        i_noisy = F.normalize(i_tr + noise_scale * torch.randn_like(i_tr), p=2, dim=-1)
        m_noisy = F.normalize(m_tr + noise_scale * torch.randn_like(m_tr), p=2, dim=-1)

        pred_energy, critique = solver.arbiter(c_noisy, i_noisy, m_noisy)
        loss_energy = F.mse_loss(pred_energy, y_tr) + 0.5 * F.binary_cross_entropy(
            pred_energy.clamp(1e-5, 1.0 - 1e-5), y_tr
        )

        # Critique alignment regularizer: encourage critique_vec to point toward the
        # semantic tension direction `(intent - cand)` when energy is non-trivial.
        desired_dir = F.normalize(m_noisy - c_noisy + 1e-6, p=2, dim=-1)
        crit_dir = F.normalize(critique + 1e-6, p=2, dim=-1)
        loss_crit = (1.0 - (crit_dir * desired_dir).sum(dim=-1)).mean()

        loss = loss_energy + 0.05 * loss_crit
        loss.backward()
        torch.nn.utils.clip_grad_norm_(solver.arbiter.parameters(), 1.0)
        opt_arb.step()
        sched_arb.step()

        if epoch in {1, 50, 100, 150, epochs_arbiter}:
            solver.arbiter.eval()
            with torch.no_grad():
                va_energy, _ = solver.arbiter(c_va, i_va, m_va)
                va_loss = F.mse_loss(va_energy, y_va).item()
                aligned_mask = y_va < 0.15
                conflict_mask = y_va > 0.75
                e_aligned = va_energy[aligned_mask].mean().item()
                e_conflict = va_energy[conflict_mask].mean().item()
            print(
                f"  Epoch {epoch:03d}/{epochs_arbiter} | "
                f"TrainLoss={loss.item():.4f} | ValMSE={va_loss:.4f} | "
                f"ValAlignedE={e_aligned:.4f} (<0.15) | ValConflictE={e_conflict:.4f} (>0.75)"
            )

    # Freeze Arbiter while training Proposer
    solver.arbiter.eval()
    for p in solver.arbiter.parameters():
        p.requires_grad_(False)

    # ------------------------------------------------------------------
    # Stage 2: Train ProposerNetwork via Unrolled Dialectic Loop
    # ------------------------------------------------------------------
    print("\n[Stage 2] Training ProposerNetwork (Unrolled Dialectic Refinement) ...")
    opt_prop = torch.optim.AdamW(
        solver.proposer.parameters(), lr=2e-3, weight_decay=1e-2
    )
    sched_prop = torch.optim.lr_scheduler.CosineAnnealingLR(
        opt_prop, T_max=epochs_proposer, eta_min=1e-4
    )

    n_tr = g_tr.shape[0]
    for epoch in range(1, epochs_proposer + 1):
        solver.proposer.train()
        opt_prop.zero_grad()

        # Unroll K dialectic steps on aligned pairs
        prev = a_tr.clone()
        crit = torch.zeros_like(a_tr)
        step_energies = []
        step_cands = []

        for _ in range(unroll_steps):
            cand = solver.proposer(a_tr, g_tr, prev, crit)
            energy, next_crit = solver.arbiter(cand, a_tr, g_tr)
            step_energies.append(energy)
            step_cands.append(cand)
            prev = cand
            crit = next_crit

        # 1. Drive final and trajectory energy below threshold
        e_final = step_energies[-1].mean()
        e_traj = torch.stack(step_energies, dim=0).mean()

        # 2. Encourage strict step-by-step monotonic energy drop
        mono_penalties = [
            F.relu(step_energies[t] - step_energies[t - 1] + 0.015).mean()
            for t in range(1, unroll_steps)
        ]
        loss_mono = sum(mono_penalties) / len(mono_penalties)

        # 3. Faithfulness anchor: keep refined thought grounded in (intent, input) synthesis
        synth_anchor = F.normalize(0.75 * g_tr + 0.25 * a_tr, p=2, dim=-1)
        loss_faith = (1.0 - (step_cands[-1] * synth_anchor).sum(dim=-1)).mean()

        # 4. Off-topic stability: when facing off-topic input, Proposer should pull
        #    calmly toward intent_manifold rather than drifting into noise
        prev_off = o_tr.clone()
        crit_off = torch.zeros_like(o_tr)
        for _ in range(2):
            cand_off = solver.proposer(o_tr, g_tr, prev_off, crit_off)
            _, crit_off = solver.arbiter(cand_off, o_tr, g_tr)
            prev_off = cand_off
        loss_off_anchor = (1.0 - (cand_off * g_tr).sum(dim=-1)).mean()

        loss = (
            1.2 * e_final
            + 0.4 * e_traj
            + 0.8 * loss_mono
            + 0.35 * loss_faith
            + 0.25 * loss_off_anchor
        )
        loss.backward()
        torch.nn.utils.clip_grad_norm_(solver.proposer.parameters(), 1.0)
        opt_prop.step()
        sched_prop.step()

        if epoch in {1, 40, 80, 120, epochs_proposer}:
            solver.proposer.eval()
            with torch.no_grad():
                val_trajs = []
                val_converged = 0
                for idx in range(g_va.shape[0]):
                    res = solver.solve(
                        input_vec=a_va[idx],
                        intent_manifold=g_va[idx],
                        surprise_entropy=0.35,
                        max_steps=8,
                        threshold=0.15,
                    )
                    val_trajs.append((res.initial_energy, res.final_energy, res.steps_used))
                    if res.status == "CONVERGED":
                        val_converged += 1

                off_finals = []
                for idx in range(g_va.shape[0]):
                    res_off = solver.solve(
                        input_vec=o_va[idx],
                        intent_manifold=g_va[idx],
                        surprise_entropy=0.90,
                        max_steps=8,
                        threshold=0.15,
                    )
                    off_finals.append(res_off.final_energy)

                mean_init = sum(t[0] for t in val_trajs) / len(val_trajs)
                mean_fin = sum(t[1] for t in val_trajs) / len(val_trajs)
                mean_steps = sum(t[2] for t in val_trajs) / len(val_trajs)
                mean_off = sum(off_finals) / len(off_finals)
            print(
                f"  Epoch {epoch:03d}/{epochs_proposer} | "
                f"Loss={loss.item():.4f} | "
                f"ValAligned: {mean_init:.3f}->{mean_fin:.3f} "
                f"(avg {mean_steps:.1f} steps, conv {val_converged}/{g_va.shape[0]}) | "
                f"ValOffTopicE={mean_off:.3f}"
            )

    # Re-enable gradients before saving clean state_dict & reset telemetry
    for p in solver.arbiter.parameters():
        p.requires_grad_(True)
    solver.reset()
    solver.eval()

    # Final validation summary
    with torch.no_grad():
        va_energy, _ = solver.arbiter(c_va, i_va, m_va)
        final_metrics = {
            "val_arbiter_aligned_energy": float(va_energy[y_va < 0.15].mean().item()),
            "val_arbiter_conflict_energy": float(va_energy[y_va > 0.75].mean().item()),
            "val_proposer_aligned_start": float(mean_init),
            "val_proposer_aligned_final": float(mean_fin),
            "val_proposer_converged_rate": float(val_converged / max(1, g_va.shape[0])),
            "val_proposer_offtopic_energy": float(mean_off),
            "train_triplets": n_tr,
            "val_triplets": int(g_va.shape[0]),
            "encoder_model": MODEL_NAME,
        }

    saved = solver.save_weights(save_path, metadata=final_metrics)
    print(f"\n[Train-DSL] Saved trained weights to: {saved}")
    print(f"[Train-DSL] Summary metrics: {final_metrics}")
    return final_metrics


if __name__ == "__main__":
    train_dsl_solver()
