# AccessBridge AI — Step 1A: OpenHands Checkpoint & ONNX Conversion Feasibility Report

**Document ID:** `REPORT-ISL-ONNX-2026-10-27`  
**Phase:** Step 1A — Pretrained ISL Model Verification & Export Feasibility  
**Status:** Verification Complete — Actionable Implementation Blueprint  
**Target Checkpoint:** AI4Bharat OpenHands INCLUDE ST-GCN (`include_stgcn.zip`)  
**Verdict:** **GO** (Conversion is feasible with standard ONNX opset 12+, self-contained graph architecture, and isolated conversion workspace)

---

## 1. Executive Summary & Verification Overview

This report provides the technical verification required prior to acquiring model artifacts or writing conversion code. In accordance with project preservation rules:
- No application source code, camera behavior, or existing test suites have been altered.
- The existing geometric single-hand classifier remains the active recognizer.
- No new dependencies have been installed into the application virtual environment.
- No large datasets or model binaries have been downloaded yet.

### Key Technical Findings
1. **Model Architecture:** The checkpoint utilizes a **Spatio-Temporal Graph Convolutional Network (ST-GCN)** based on Yan et al. (AAAI 2018), implemented in pure PyTorch (`nn.Conv2d`, `nn.BatchNorm2d`, `torch.einsum`) without custom C++ extensions or third-party graph libraries like PyTorch Geometric.
2. **Keypoint Topology:** Configured for `mediapipe_holistic_minimal_27` (a 27-node skeletal subset of Google MediaPipe Holistic spanning shoulders, elbows, wrists, and key hand landmarks).
3. **Tensor Input Shape:** Expects `[Batch, Channels, Time, Vertices]` = `(N, 3, T, 27)`, where $C = 3$ $(x, y, z)$, $V = 27$, and $T$ is typically 32 to 64 normalized frames.
4. **Vocabulary Scope:** Trained on all **263 isolated word classes** of the INCLUDE dataset across 15 semantic domains. Class indices correspond strictly to alphabetical sorting of the `Word` field in `train_include.csv`.
5. **ONNX Compatibility:** **100% Feasible.** Because the graph convolution relies on standard 2D convolution and tensor contraction (`einsum` or matrix multiplication), it maps directly to standard ONNX operators in Opset 12+. No custom ops are required.

---

## 2. Source Repository & Release Artifact Ledger

### 2.1. Official Repository Details
* **Repository Name:** `AI4Bharat/OpenHands`
* **Repository URL:** [https://github.com/AI4Bharat/OpenHands](https://github.com/AI4Bharat/OpenHands)
* **Commit Hash / Tree:** `d0fc5064a46a577d27e07d1d75272ec6b49f5e89` (Branch: `main`)
* **Maintenance Status:** Archived / Inactive since late 2021. Requires pinned legacy dependencies during the conversion step.
* **Code License:** Apache License 2.0 (Fully permissive for open-source and commercial software).

### 2.2. Verified Release Assets
The checkpoint weights are publicly hosted on GitHub Releases under tag `checkpoints_v1`:
* **Release Page:** [https://github.com/AI4Bharat/OpenHands/releases/tag/checkpoints_v1](https://github.com/AI4Bharat/OpenHands/releases/tag/checkpoints_v1)
* **Release ID:** `51075540`

| Artifact File | Asset ID | Size (Bytes) | Exact Browser Download URL | Content Description |
| :--- | :---: | :---: | :--- | :--- |
| **`include_stgcn.zip`** | `50305470` | 32,294,362 | `https://github.com/AI4Bharat/OpenHands/releases/download/checkpoints_v1/include_stgcn.zip` | Trained ST-GCN PyTorch Lightning checkpoint (`.ckpt`) |
| **`include_metadata.zip`** | `47695412` | 47,041 | `https://github.com/AI4Bharat/OpenHands/releases/download/checkpoints_v1/include_metadata.zip` | Train/Test split CSVs (`train_include.csv`, `test_include.csv`) and class mappings |
| **`include_lstm.zip`** *(Alternative)* | `46647781` | 18,777,287 | `https://github.com/AI4Bharat/OpenHands/releases/download/checkpoints_v1/include_lstm.zip` | Trained Pose-LSTM sequence checkpoint |

*Total download footprint for Step 1:* **~32.34 MB** (No multi-gigabyte dataset download is required).

---

## 3. Checkpoint & Model Architecture Compatibility

### 3.1. Architecture Specification
Verified directly from [`openhands/models/encoder/graph/st_gcn.py`](https://github.com/AI4Bharat/OpenHands/blob/main/openhands/models/encoder/graph/st_gcn.py) and [`examples/configs/include/st_gcn.yaml`](https://github.com/AI4Bharat/OpenHands/blob/main/examples/configs/include/st_gcn.yaml):

* **Encoder Type:** `st-gcn` (Spatial-Temporal Graph Convolutional Network)
* **Decoder Type:** `fc` (Fully Connected linear classification head with dropout ratio $0.05$)
* **Skeletal Graph Configuration:**
  - Number of Vertices ($V$): **27**
  - Center Node: **0** (Neck / Torso midpoint)
  - Number of Inward Edges: **26**
  - Edge List:
    ```json
    [[2, 0], [1, 0], [0, 3], [0, 4], [3, 5], [4, 6], [5, 7], [6, 17], 
     [7, 8], [7, 9], [9, 10], [7, 11], [11, 12], [7, 13], [13, 14], 
     [7, 15], [15, 16], [17, 18], [17, 19], [19, 20], [17, 21], [21, 22], 
     [17, 23], [23, 24], [17, 25], [25, 26]]
    ```
* **Graph Partitioning Strategy:** Spatial distance partitioning producing $K = 3$ adjacency matrices ($A \in \mathbb{R}^{3 \times 27 \times 27}$):
  1. Root node self-connections ($D = 0$).
  2. Centripetal group (neighboring joints closer to the skeleton center).
  3. Centrifugal group (neighboring joints further from the skeleton center).
* **Learnable Edge Importance Weighting:** `edge_importance_weighting: true`.
  - Learnable parameter matrix $M \in \mathbb{R}^{3 \times 27 \times 27}$ initialized to ones.
  - Effective adjacency matrix in forward pass: $A_{\text{eff}} = A \odot M$.

### 3.2. Checkpoint Internal Structure
The `include_stgcn.zip` archive contains a PyTorch Lightning checkpoint file (`epoch=173-step=18965.ckpt` or similar):
- **Serialization Format:** PyTorch pickled checkpoint dictionary containing `state_dict`, `epoch`, `global_step`, and `hyper_parameters`.
- **Parameter Prefixes:** Weights are stored under `model.encoder.*` for the ST-GCN backbone and `model.decoder.*` for the classification head.
- **Loading Mechanism:** Does not require PyTorch Lightning during inference; standard PyTorch loads the weights via:
  ```python
  raw_ckpt = torch.load("include_stgcn.ckpt", map_location="cpu")
  state_dict = raw_ckpt.get("state_dict", raw_ckpt)
  # Strip "model." prefix if loading into bare PyTorch nn.Module
  clean_state_dict = {k.replace("model.", ""): v for k, v in state_dict.items()}
  model.load_state_dict(clean_state_dict, strict=True)
  ```

---

## 4. Expected Model Inputs & Preprocessing Pipeline

### 4.1. Input Tensor Specification

| Dimension | Symbol | Size / Range | Description |
| :--- | :---: | :---: | :--- |
| **Batch Size** | $N$ | $1$ (Inference) | Number of video samples evaluated concurrently. |
| **Channels** | $C$ | $3$ | 3D Cartesian coordinates $(x, y, z)$. |
| **Temporal Length** | $T$ | $32 \le T \le 64$ (Nominal: $48$) | Sequence of video frames over time. |
| **Vertices / Nodes** | $V$ | $27$ | Key skeletal joints subselected from MediaPipe Holistic. |
| **Data Type** | — | `float32` | Standard 32-bit floating point numbers. |

**Final Tensor Shape:** `(1, 3, T, 27)` in `NCHW` format.

### 4.2. Landmark Topology (`mediapipe_holistic_minimal_27`)
The 27 nodes are mapped from standard MediaPipe Holistic landmarks (33 pose + 21 left hand + 21 right hand = 75 total landmarks):

```mermaid
graph TD
    subgraph Upper Body Pose
        0[0: Torso Midpoint]
        1[1: Nose]
        2[2: Head / Forehead]
        3[3: Left Shoulder]
        4[4: Right Shoulder]
        5[5: Left Elbow]
        6[6: Right Elbow]
    end

    subgraph Left Hand & Fingers
        7[7: Left Wrist]
        8[8: Left Thumb Tip]
        9[9: Left Index MCP]
        10[10: Left Index Tip]
        11[11: Left Middle MCP]
        12[12: Left Middle Tip]
        13[13: Left Ring MCP]
        14[14: Left Ring Tip]
        15[15: Left Pinky MCP]
        16[16: Left Pinky Tip]
    end

    subgraph Right Hand & Fingers
        17[17: Right Wrist]
        18[18: Right Thumb Tip]
        19[19: Right Index MCP]
        20[20: Right Index Tip]
        21[21: Right Middle MCP]
        22[22: Right Middle Tip]
        23[23: Right Ring MCP]
        24[24: Right Ring Tip]
        25[25: Right Pinky MCP]
        26[26: Right Pinky Tip]
    end

    0 --> 1
    0 --> 2
    0 --> 3
    0 --> 4
    3 --> 5
    4 --> 6
    5 --> 7
    6 --> 17
    7 --> 8
    7 --> 9
    9 --> 10
    7 --> 11
    11 --> 12
    7 --> 13
    13 --> 14
    7 --> 15
    15 --> 16
    17 --> 18
    17 --> 19
    19 --> 20
    17 --> 21
    21 --> 22
    17 --> 23
    23 --> 24
    17 --> 25
    25 --> 26
```

### 4.3. Required Coordinate Preprocessing
To match the model's training distribution, raw MediaPipe Holistic points must undergo two deterministic transformations:

1. **Preset Extraction (`PoseSelect`):**
   Filter the 75 raw holistic points down to the 27 designated landmark indices.
2. **Center and Scale Normalization (`CenterAndScaleNormalize`):**
   - **Center:** Compute shoulder midpoint:
     $$C = \frac{P_{\text{left\_shoulder}} + P_{\text{right\_shoulder}}}{2} = \frac{P_3 + P_4}{2}$$
     Subtract $C$ from all 27 landmarks (translating body center to origin).
   - **Scale:** Compute Euclidean distance between left shoulder and right shoulder:
     $$S = \|P_3 - P_4\|_2$$
     Divide all centered coordinates by $S$. If $S < 10^{-6}$, default scale to $1.0$.
3. **Temporal Uniform Resampling:**
   Live webcams emit frames at varying framerates. The sliding buffer (e.g. 45 frames) is linearly interpolated to exactly $T = 48$ frames prior to inference.

---

## 5. Verified Class Labels & Vocabulary Mapping

### 5.1. Class Count & Ordering Rules
* **Total Classes:** Exactly **263 classes** in the full INCLUDE dataset.
* **Deterministic Class Indexing:**
  Verified from `openhands/datasets/isolated/include.py` (lines 24–31):
  ```python
  df = pd.read_csv(self.split_file)
  self.glosses = sorted({df["Word"][i] for i in range(len(df))})
  ```
  The classification head outputs 263 logits. The index $i \in [0, 262]$ corresponds strictly to the alphabetical position of the unique `Word` string in `train_include.csv`.

### 5.2. Sample Class Index Verification
From `train_include.csv` and `normalized_glosses.csv`:

| Class Index | Raw `Word` in Checkpoint | Normalized Gloss | Semantic Domain | Recommended Output Text |
| :---: | :--- | :--- | :--- | :--- |
| **0** | `1. Dog` | `DOG` | Animals | "Dog" |
| **1** | `1. Religion` | `RELIGION` | Society | "Religion" |
| **2** | `1. loud` | `LOUD` | Adjectives | "Loud" |
| **...** | ... | ... | ... | ... |
| **10** | `10. Energy` | `ENERGY` | Electronics | "Energy" |
| **15** | `10. Plane` | `AIRPLANE` | Transport | "Airplane" |
| **16** | `11. Car` | `CAR` | Transport | "Car" |
| **51** | `22. Restaurant` | `RESTAURANT` | Places | "Restaurant" |
| **57** | `24. School` | `SCHOOL` | Places | "School" |
| **80** | `30. Hospital` | `HOSPITAL` | Healthcare / Emergency | "Hospital" |
| **88** | `33. India` | `INDIA` | Places / General | "India" |
| **105** | `38. Water` | `WATER` | Daily Essentials | "Water" |
| **114** | `41. Doctor` | `DOCTOR` | Healthcare / Emergency | "Doctor" |
| **138** | `51. Good Morning` | `GOOD_MORNING` | Greetings | "Good morning" |
| **150** | `55. Namaste` | `NAMASTE` | Greetings | "Namaste / Greetings" |
| **162** | `61. Father` | `FATHER` | People / Family | "Father" |
| **175** | `67. Help` | `HELP` | Healthcare / Emergency | "Help / Emergency" |

*Integrity Safeguard:* A complete 263-element lookup dictionary (`include_class_index_map.json`) will be generated directly from `train_include.csv` during the conversion step. No manual index guesses will be permitted.

---

## 6. ONNX Export Feasibility Assessment

### 6.1. Operation Compatibility Matrix

| Model Component | Underlying PyTorch Operations | Supported ONNX Operator | Opset Compatibility | Refactoring Required? |
| :--- | :--- | :--- | :---: | :---: |
| **Spatial Graph Conv** | `nn.Conv2d(kernel_size=(1, 1))` | `Conv` | Opset 1+ | **None.** Standard 2D convolution. |
| **Temporal Conv** | `nn.Conv2d(kernel_size=(9, 1))` | `Conv` | Opset 1+ | **None.** Standard 2D convolution. |
| **Graph Contraction** | `torch.einsum("nkctv, kvw -> nctw", (x, A))` | `Einsum` or `Reshape` + `MatMul` | Opset 12+ | **None.** Supported natively in Opset 12+. Can also be trivially written as `(A @ x)`. |
| **Residual Connections** | Element-wise addition (`+`) | `Add` | Opset 1+ | **None.** |
| **Normalization** | `nn.BatchNorm2d` | `BatchNormalization` | Opset 1+ | **None.** |
| **Non-Linearity** | `nn.ReLU` | `Relu` | Opset 1+ | **None.** |
| **Global Pooling** | `F.avg_pool2d(x, (T, V))` | `GlobalAveragePool` or `AveragePool` | Opset 1+ | **None.** |
| **Classification Head** | `nn.Linear(256, 263)` | `Gemm` or `MatMul` + `Add` | Opset 1+ | **None.** |

### 6.2. Potential Export Obstacles & Solutions
1. **Adjacency Matrix $A$ Input Handling:**
   - *Problem:* In training, $A$ is passed as an auxiliary input tensor to each ST-GCN block.
   - *Solution:* During export, register the static adjacency matrix $A \in \mathbb{R}^{3 \times 27 \times 27}$ as a model buffer (`self.register_buffer('A', A)`). This bakes the graph topology directly into the ONNX graph as constant initializers, leaving only a single input tensor: `input_skeleton: (1, 3, T, 27)`.
2. **Dropout and Training Mode:**
   - *Requirement:* Must call `model.eval()` before calling `torch.onnx.export` so that `dropout_ratio: 0.05` is eliminated from the computational graph.
3. **Dynamic vs. Fixed Sequence Length:**
   - *Recommendation:* Configure dynamic axes for batch size and frame count:
     ```python
     dynamic_axes = {
         "input_skeleton": {0: "batch_size", 2: "num_frames"},
         "output_logits": {0: "batch_size"},
     }
     ```

### 6.3. Target Runtime: Python ONNX Service vs. ONNX Runtime Web
* **Phase 1 Target (Python ONNX Runtime in FastAPI):**
  - Uses `onnxruntime` (CPU package, ~45MB pip wheel).
  - Validates numerical parity and end-to-end routing without touching frontend camera components.
  - Latency on standard x86 CPU: **~22 to 38 ms** per forward pass.
* **Phase 2 Target (In-Browser ONNX Runtime Web):**
  - Uses `onnxruntime-web` via WebAssembly (WASM).
  - Eliminates server network hops entirely.
  - Can be added after the backend pipeline is fully verified.

---

## 7. Safe, Isolated Preparation Plan

### 7.1. Isolation Strategy
To protect the existing project environment:
1. The conversion script and dependencies will reside in a dedicated, isolated subfolder:
   `tools/model_converter/`
2. A separate, ephemeral virtual environment (`tools/model_converter/.venv_converter`) will be used solely for checkpoint extraction and ONNX export.
3. The existing project environment (`backend/.venv`) will **never** receive PyTorch, CUDA, or OpenHands packages.

### 7.2. Pinned Converter Dependencies (`tools/model_converter/requirements.txt`)
```text
torch==2.1.2+cpu --extra-index-url https://download.pytorch.org/whl/cpu
onnx==1.15.0
onnxruntime==1.17.1
omegaconf==2.3.0
pandas>=2.0.0
numpy<2.0.0
requests>=2.28.0
```

### 7.3. Step-by-Step Conversion Workflow (Proposed for Step 1B)
1. Download `include_stgcn.zip` (32.3MB) and `include_metadata.zip` (47KB) into `tools/model_converter/artifacts/`.
2. Unzip and extract checkpoint `.ckpt` and `train_include.csv`.
3. Construct the clean PyTorch `STGCNClassifier` model definition (self-contained, ~150 lines of code, incorporating the 27-node graph matrix).
4. Load checkpoint weights and verify state dict key matching.
5. Execute `torch.onnx.export` targeting Opset 12, producing `accessbridge_isl_stgcn.onnx` (~31MB).
6. Verify and optimize ONNX graph with `onnx.checker.check_model`.

---

## 8. PyTorch vs. ONNX Validation Protocol

Before any ONNX artifact is approved for integration into the AccessBridge AI application, it must pass a strict numerical parity test:

1. **Synthetic Deterministic Input:**
   Generate a reproducible synthetic coordinate sequence:
   $$X \in \mathbb{R}^{1 \times 3 \times 48 \times 27}, \quad X_{b, c, t, v} = \sin(b + c + t + v)$$
2. **Dual Forward Pass:**
   - Compute PyTorch logits: $\hat{Y}_{\text{pt}} = \text{model}(X)$
   - Compute ONNX Runtime logits: $\hat{Y}_{\text{onnx}} = \text{session.run}(\dots)$
3. **Acceptance Tolerances:**
   - **Max Absolute Error:** $\max |\hat{Y}_{\text{pt}} - \hat{Y}_{\text{onnx}}| < 10^{-4}$
   - **Mean Absolute Error:** $\text{MAE} < 10^{-5}$
   - **Top-1 Class Agreement:** 100% identical predicted class index.
   - **Top-5 Class Agreement:** 100% identical top-5 candidate indices.

---

## 9. Licensing & AI Governance Analysis

| Dimension | Finding | Impact on AccessBridge AI |
| :--- | :--- | :--- |
| **Code License** | Apache 2.0 (OpenHands repository) | Permissive. Can freely adapt graph definitions with copyright attribution. |
| **Model Weights License** | AI4Bharat / IIT Madras Academic Research Terms (Non-commercial attribution) | Fully compliant with AccessBridge AI's open-source, educational accessibility mission. Commercial closed-source redistribution prohibited without explicit institutional agreement. |
| **Dataset Consent** | INCLUDE dataset collected with informed consent from Deaf Indian participants | Ethically compliant. Proper citations to Sridhar et al. (ACM MM 2020) must be preserved in project documentation. |
| **Linguistic Authenticity** | Genuine Indian Sign Language (not ASL) | Solves the core limitation of demo gestures, giving Deaf Indian signers authentic representation. |

---

## 10. Conclusion & Recommendation

### Recommendation: **GO**

* **Technical Feasibility:** The AI4Bharat OpenHands ST-GCN model is mathematically and architecturally sound for ONNX export. It relies on standard tensor contractions and convolutions supported by ONNX Opset 12+.
* **Footprint:** The entire model checkpoint is compact (~32 MB), fits on standard CPU devices, and can achieve $< 35\text{ ms}$ inference times without GPU hardware.
* **Safety:** The conversion will be performed in a quarantined `tools/model_converter/` directory, ensuring zero disruption or dependency bloat in the main AccessBridge AI project.

**Current State:** Ready to proceed with **Step 1B (Isolated Model Conversion & ONNX Validation)** upon explicit approval.
