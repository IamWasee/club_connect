# RSNA 2026 Knee Abnormality Detection — where the score actually is

Research compiled 2026-09-11. Six weeks to the 22 October deadline.

Confidence is stated per claim on a three-point scale:
**[High]** = directly measured, by you or by a named source with numbers.
**[Medium]** = published result in an adjacent setting, or a single forum measurement.
**[Low]** = mechanism is plausible, evidence is indirect or absent.

---

## 0. The finding that reframes the question

You asked how to break an ensemble plateau. The competition forum says the plateau
is not where you think it is.

**Single models, no fold ensembling, are scoring 0.92–0.94 on this public
leaderboard.** Your nine-arm, five-fold, rank-averaged blend is at 0.880.

| source (Kaggle forum, thread 735304) | claim |
|---|---|
| Scott Willis (now 1st, 0.955) | "I'm at 0.938 with a single model, single fold" — later 0.947 with 5 folds |
| Tucker Arrants (11th, 0.952) | "Single model 0.934 @ 224px … 0.943 with some tweaks, still @ 224px" |
| Yann Majewski | "0.936 lb, single fold, small resnet model, 224x224" |
| tennogh (70th) | "0.942 raw, 0.943 with TTA at 288x288" |
| k256.dev | "single(5-fold) model 0.926 @ 336px — LLM output labels only" |
| Tim Krige | "I am on a single model. OOF AUC = LB AUC within noise, 0.92" |
| Tom Aindow (53rd) | "Single model 0.915, DinoV2 based" |
| Dread Development (137th) | one CoAtNet-384 run, no folds, 0.936–0.938 |

Current public LB: 1st = 0.955, 10th = 0.952, 50th = 0.946. You are ~2,133 / 3,447
at 0.880. **[High]** — read off the leaderboard and the threads on 2026-09-11.

Two consequences, and they are the whole point of this document:

1. **Your ensemble is not saturated at a frontier. It is saturated roughly 0.05
   below where one competently-built single model already sits.** A 224-px ResNet
   on one fold beats your nine-arm blend by 0.056.

2. **Therefore every question you asked is second-order.** Best case, a better
   combiner is worth +0.003; a ranking loss +0.002–0.01; a feature pyramid
   +0.01–0.02 on two labels. Your deficit is 0.05–0.07. Changes of kind at the
   combiner cannot close it. The gap is upstream — in the labels and in what the
   model is shown.

I answer all six questions below with real citations, because you asked and because
several of the answers are worth having. But the ordering of your six weeks should
be Section 1, then Section 6, then Sections 2–5.

Two forum voices put it the same way, unprompted:
Tom Aindow — "Highly doubt the top results are ensembles … Public notebooks just
ensemble early on to try and get a high leaderboard score and exposure/kudos.
Waste of time IMO." PC Jimmmy — "9 days into a competition is a very silly time to
be wasting efforts refining ensemble models." **[Medium]** — opinion, but from
people at 0.915 and above.

---

## 1. The label key is almost certainly your 0.05

### 1.1 You have measured label *recall*. Nobody has shown me your label *precision*.

Everything you reported about your label key is a recall statistic: "the share of
gold-positive cases whose report mentions the finding at all: ACL 83%, Effusion 77%,
Fracture 56%, Synovitis 44%, PF OA 33%."

A competitor audited the other direction, by hand, on 20 of the 58 gold studies —
240 label decisions (thread 733826, Cho Royou):

```
Overall agreement:            198/240 = 82.5%
Positive predictive agreement:  68/93 = 73.1%   <-- precision
Positive recall:                68/85 = 80.0%
TP 68   FP 25   FN 17   TN 130
```

**False positives outnumber false negatives, 25 to 17.** **[High]** — hand-audited,
published with per-study examples.

That matters far more than recall for AUC on a rare label. Contaminating a small
positive pool with true negatives pulls AUC toward 0.5 fast. For a label with ~7%
prevalence, if 27% of your labelled positives are actually negative, the measured
AUC is roughly `0.73·AUC_clean + 0.27·0.5`. At AUC_clean = 0.85 that reads 0.755;
push precision down to 55% and it reads 0.68. **Your Fracture 0.650 is the
signature of a precision problem, not a vision problem.** **[Medium]** — the
arithmetic is exact under a random-contamination model; the model is a
simplification.

### 1.2 The gold labels are severity- and acuity-thresholded. Your four worst labels are the four with the strictest thresholds.

From the host's pinned Overview (thread 733343, by Dr Jacob Kazam). Note the
sentence that governs everything: *"In each case, ambiguous or borderline findings
('on the fence') were graded as negative to favor specificity."*

| label | gold criterion (paraphrased from the host post) | your AUC |
|---|---|---|
| **Acute fracture** | an **acute** cortical break or fracture line | **0.650** |
| **Lateral meniscus** | abnormal signal **definitely contacting the surface on ≥2 images**, or morphologic abnormality; intrasubstance degeneration that does not reach the surface is **negative** | **0.696** |
| **ACL** | **high-grade** partial or full-thickness; **>50% of fibers** disrupted; mild signal change / degeneration / thickening without discontinuity is **negative** | **0.715** |
| **MCL** | **high-grade** partial or complete **acute** tear; low-grade sprains and chronic or remote stress changes are **negative** | **0.736** |
| Medial/Lateral/PF OA | **moderate or large area (~≥1 cm)** of **high-grade** (>50% thickness) cartilage loss | 0.881 / 0.808 / 0.803 |
| Effusion | a **moderate or large** amount of fluid | 0.850 |
| Baker's | a **moderate or large** fluid collection | 0.912 |
| Contusion | bone marrow oedema-like signal from impact, **without a discrete fracture line** | 0.830 |

That is not a coincidence. Your four worst labels are exactly the four where a
report sentence containing the finding's name is usually **negative** under the gold
criteria: "ACL sprain", "mucoid degeneration of the ACL", "low-grade MCL strain",
"chronic MCL thickening", "intrasubstance degenerative signal in the lateral
meniscus", "old healed fracture", "avulsion fragment", "stress reaction".
**[Medium]** — the criteria are quoted from the host; the attribution of your
per-label ranking to them is my inference, but it is testable in an hour.

Note also that **Contusion and Fracture are defined in opposition to each other** —
contusion is oedema *without* a fracture line. Any extractor that maps "bone marrow
oedema" to both, or to neither consistently, damages both columns.

A competitor running a very similar pipeline (DINOv2-small, 12 labels, report-derived
OOF targets, grouped folds) published their per-label OOF table (thread 735154):

| label | their OOF | your OOF | Δ |
|---|---|---|---|
| Fracture | **0.848** | **0.650** | **−0.198** |
| ACL | 0.797 | 0.715 | −0.082 |
| Contusion | 0.801 | 0.830 | +0.029 |
| Lateral Meniscus | 0.739 | 0.696 | −0.043 |
| Synovitis | 0.821 | 0.880 | +0.059 |
| Effusion | 0.811 | 0.850 | +0.039 |

Their macro (0.7931, 3 folds) is *below* yours (0.8034, 5 folds). Their Fracture is
0.198 above yours. **A 0.2 per-label gap against a comparable model with a different
label key is a labelling difference, not a modelling one.** **[High]** — both
numbers are published; the causal attribution is **[Medium]**.

### 1.3 Your rank-sharpening prior may be actively wrong

You train "BCE against soft report-derived targets, rank-sharpened per label to the
gold prevalence."

The gold 58 are not a prevalence sample. From thread 733932: *"Every gold study has
at least one positive finding; mean 4.14 per study."* 4.14/12 = **34.5% average
positive rate across the twelve labels in the gold set.** For comparison, a
competitor's report-derived positive counts over 2,652 studies (thread 735154) imply
Fracture ≈ 6.7%, Lateral OA ≈ 15%, Medial OA ≈ 20%.

If you are sharpening each label's soft targets so that the positive mass matches
gold prevalence, you are forcing roughly 2–5× too many positives for the rare
labels, and the studies promoted into the positive set are the marginal ones —
exactly the cases the gold annotators graded negative under "on the fence =
negative". **[Medium]** — I cannot see your code, so I cannot confirm you are
sharpening to *gold-set* prevalence rather than to a corrected estimate. If you are,
this is a bug and it is large. Check it first; it is a five-minute read.

Two further notes on rank-sharpening:
- At **inference** it is a per-label monotone transform, so it cannot change AUC at
  all — a pure no-op. **[High]** (AUC reads only order.)
- At **training** it changes which studies are positive, which is the part that can
  hurt.

### 1.4 What the silence means is label-specific, and blanket handling is worse than none

The single most useful published experiment in this competition (thread 733932,
stevenleehans, 40 votes) measured, on the gold set:

| finding | P(gold+ \| report **silent**) | P(gold+ \| report **speaks**) |
|---|---|---|
| Synovitis | 0.34 | 0.76 |
| PF OA | 0.21 | 0.41 |
| Baker's | **0.03** | 0.44 |
| Medial OA | **0.00** | 0.36 |

And then ran the imputation experiment:

```
v1  baseline LLM key                                   macro vs gold  0.8780
v2  fill undecided Synovitis cells from Effusion only                 0.8873
v3  learned ridge imputation of all twelve                            0.8805   <-- worse than v2
    (oracle-selected which labels to impute, using gold)              0.8845   <-- still worse than v2
```

Synovitis alone moved 0.678 → 0.790. The blanket version lost on Baker's (−0.029),
Contusion (−0.031) and Lateral OA (−0.019), because for those labels **silence is
the label**. **[High]** — measured and published with the ablation.

The general lever they found: *a field that is not about the finding can predict it
better than the field that is.* LLM Effusion field → gold Synovitis = 0.7115, versus
LLM Synovitis field → gold Synovitis = 0.6780. Gold co-occurrence P(syn|eff) = 0.63
vs P(syn|no eff) = 0.22.

The direct read-across for you: **Contusion → Fracture** is the same shape of
relationship (acute trauma co-occurs), and Contusion is one of your strong columns
(0.830) while Fracture is your weakest (0.650).

### 1.5 What to actually do, in order

1. **Measure per-label precision and recall of your key against all 58 gold
   studies, as a 2×2 per label.** You have recall; get the other cell. One hour.
2. **Re-extract with grade/acuity as an explicit structured field**, not as part of
   a yes/no. Ask the labeller for: finding present? grade (low/high, <50%/>50%,
   mild/moderate/large)? acuity (acute/chronic/old/post-surgical)? surface-contacting
   (menisci)? explicitly negated? not addressed? Then apply the *host's* thresholds
   as a separate, tunable rule on top. The threshold is a hyperparameter you can fit
   on 58 studies; the extraction is not.
   - The host has explicitly confirmed commercial LLM APIs are permitted for this:
     Po-Hao Chen, thread 733965, *"You can use LLM API, such as those from OpenAI, to
     read the reports to generate the labels."* **[High]**
   - Corroborating warning from Tom Aindow (thread 735826): asking an LLM for its
     *confidence* conflates confidence-in-reading-the-report with
     probability-the-finding-is-present-at-gold-threshold. Ask for the grade, then
     threshold yourself.
3. **Treat "not addressed" as a third state**, and impute only where you have
   measured that silence is uninformative (Synovitis, PF OA), never where it is
   informative (Baker's, Medial OA). Use a pre-registered rule, not a fitted one —
   the fitted version measurably lost.
4. **Audit laterality.** The host confirmed (thread 733826) that *"both knees may
   occasionally be scanned under one StudyInstanceUID"*, with report text or DICOM
   metadata adjusted so participants can disambiguate. Your pipeline mirrors every
   knee to read as a left one. Both of your *lateral* labels underperform their
   *medial* counterparts (0.696 vs 0.877; 0.808 vs 0.881). Some of that is genuine
   prevalence — medial tears and medial OA are commoner, and a competitor's counts
   show Lateral Meniscus 485 positives vs Medial Meniscus 1073. But a partial
   mirroring failure produces exactly this signature, and it costs an afternoon to
   rule out. **[Low]** on it being a bug, **[High]** that it is cheap to check.

Expected value: Fracture is 1/12 of the macro. Moving it 0.650 → 0.848 (the number a
comparable model gets with a different key) is **+0.0165 macro internal on its own**.
Doing the same for ACL, MCL and Lateral Meniscus plausibly compounds to +0.03–0.05.
**[Medium]**

---

## 2. Q1 — Does anything beat rank-averaging when members correlate 0.69–0.88?

**Short answer: no, and the reason is arithmetic rather than a missing technique.**

The ensemble error decomposes into bias, variance and covariance (Ueda & Nakano
1996; Brown, Wyatt, Harris & Yao, *Information Fusion* 2005). For M averaged members
with mean pairwise correlation ρ̄, the variance term collapses to
`σ²(ρ̄ + (1−ρ̄)/M)`. At ρ̄ ≈ 0.8 and M = 9 you have already realised 97% of the
reduction that M = ∞ would give. Your greedy trace —

```
0.7811 → +0.0129 → +0.0048 → +0.0021 → +0.0014 → +0.0008 → +0.0002 → +0.0002 → −0.0000
```

— is that curve, drawn from data. **No combiner recovers diversity that is not in
the members.** **[High]** — this is a theorem plus your own measurement.

Relevant: a competitor measured their paired seed-to-seed noise floor at **0.0020
macro** on 3 folds (thread 735154). Your last four greedy increments are 2–10×
*below* a plausible noise floor. They are not small gains; they are not gains.
**[High]**

Things that genuinely differ from equal-weight rank averaging, best first:

### 2a. Cross-label stacking — the only one I'd actually spend a day on
Fit a second stage per label over the **9 arms × 12 labels = 108 OOF scores**, not
just that label's 9. This lets Fracture borrow from Contusion, and Synovitis from
Effusion, in *prediction* space — which is exactly the borrowing that was measured to
work in *label* space (§1.4, 0.678 → 0.790).

Literature: classifier chains (Read, Pfahringer, Holmes & Frank, *Machine Learning*
2011); ML-GCN (Chen et al., CVPR 2019); **CheXGCN** — Chen, Li et al., "Label
Co-Occurrence Learning With Graph Convolutional Networks for Multi-Label Chest X-Ray
Image Classification", *IEEE JBHI* 2020, which is the closest published analogue
(multi-label, medical, AUC-scored). **[Medium]** for the method; **[High]** that the
specific Fracture↔Contusion and Synovitis↔Effusion couplings exist in this dataset.

Apply the lesson from §1.4 though: the blanket version lost. Pre-register which
labels may borrow and from what, based on measured co-occurrence, and regularise
hard. Fit and validate on the *same grouped folds*, or you will fit the site leak.

### 2b. Caruana greedy selection **with replacement**, bagged, per label
Caruana, Niculescu-Mizil, Crew & Ksikes, "Ensemble Selection from Libraries of
Models", ICML 2004; and Caruana, Munson & Niculescu-Mizil, "Getting the Most Out of
Ensemble Selection", ICDM 2006. You did forward selection *without* replacement,
which cannot weight. With replacement, a model can be picked repeatedly, which is
equivalent to integer weighting; the 2006 paper adds **sorted-ensemble
initialisation** (seed with the best N) and **bagged model selection** to stop the
hillclimb overfitting the OOF set. Expected: +0.001–0.003, i.e. the same order as
the +0.0005 you already got from per-label weights. **[Medium]**

### 2c. The AUC-optimal linear combination (the one that actually uses the covariance)
This is the only classical combiner whose *derivation* is about correlated members.
Su & Liu (*JASA* 1993) show that under multivariate normality the linear combination
maximising AUC has coefficients `w ∝ (Σ₁ + Σ₀)⁻¹ (μ₁ − μ₀)` — a Fisher-style
direction that explicitly divides out the between-member covariance. Pepe, Cai &
Longton (*Biometrics* 2006) give the distribution-free version that maximises the
empirical Mann–Whitney statistic; Liu et al. give a min–max variant for many markers.
With 9 members and thousands of OOF rows per label this is estimable in seconds.
**[Medium]** — it is the principled version of what you already tried, and should be
worth about the same, but it is one scipy call and it tells you something: if the
covariance-aware optimum is no better than equal weights, your members really are
interchangeable and you can stop.

### 2d. Decorrelate at training time instead of combining better
This is the actual change of kind. Negative correlation learning (Liu & Yao, *Neural
Networks* 1999; Shi et al., "Crowd Counting with Deep Negative Correlation Learning",
and the TPAMI 2019 follow-up) adds an explicit penalty pushing members' errors apart.
Cheaper axes available to you today:
- **different label keys per arm.** A forum observation (SpeedSci, thread 735304):
  "v10 labels + DINOv2 outperformed v9 labels + DINOv2 — but when I switched to
  ConvNeXt, v9 labels + ConvNeXt actually did better than v10 + ConvNeXt." If the
  label key interacts with the architecture, key-diversity is a free diversity axis
  you are not using — all nine of your arms share one key. **[Low]** on magnitude,
  **[Medium]** that the interaction is real.
- different physical crop (140 mm vs 170 mm), different slice spans, different losses
  (BCE vs pairwise, §3).

### 2e. Things that will not help
- Rank vs logit vs probability averaging, Gaussian-rank, power-transformed ranks.
  All are monotone or near-monotone re-parameterisations of the same consensus. **[High]**
- Model soups (Wortsman et al., ICML 2022). They match ensembling at 1/M inference
  cost; inference cost is not your binding constraint. **[Medium]**
- More arms. Your own greedy trace settles this. **[High]**

---

## 3. Q2 — Ranking objectives instead of BCE

### The evidence
The serious line of work is Tianbao Yang's group:

- **Yuan, Yan, Sonka & Yang, "Large-Scale Robust Deep AUC Maximization: A New
  Surrogate Loss and Empirical Studies on Medical Image Classification", ICCV 2021**
  (arXiv:2012.03173). Proposes the **AUC min-max margin loss (AUC-M)**, more robust
  than the AUC square loss. Headline result, in the authors' words: the method
  *"achieved the 1st place on Stanford CheXpert competition on Aug. 31, 2020"*,
  *"ranked 1 out of 150+ submissions, with a 2%+"* improvement over the Stanford
  baseline on private test data, plus Top-1% on the Kaggle 2020 Melanoma competition.
  Code: `Optimization-AI/ICCV2021_DeepAUC`; library: **LibAUC** (libauc.org), which
  ships a multi-label AUROC example on CheXpert with DenseNet-121. **[High]** that
  the result is as stated; **[Medium]** that "2%+" transfers to your setting.
- **Yuan, Guo, Xu, Ying & Yang, "Compositional Training for End-to-End Deep AUC
  Maximization", ICLR 2022.** Exists because plain AUC min-max training degrades
  *feature* learning; CDAM alternates a CE step and an AUC step. **This is the
  practical caveat you need: AUC losses want a CE warm start, or they lose.** **[High]**
- Survey: Yang & Ying, "AUC Maximization in the Era of Big Data and AI: A Survey",
  *ACM Computing Surveys* 2022.
- The scrappier Kaggle-native option is `iridiumblue/roc-star`, a differentiable AUC
  surrogate with an epoch-lagged positive/negative buffer. Widely tried, mixed
  reports, no peer-reviewed numbers. **[Low]**

### What I'd actually do with it, and it isn't drop-in AUC-M
Your label noise is **asymmetric and structured**: mentions are ~73% precise, silence
is label-specific, grades are thresholded. That structure fits a **pairwise ranking
loss over confident pairs** far better than it fits any absolute-target loss:

> For each label, form pairs (explicitly-affirmed-at-or-above-gold-grade, explicitly-negated)
> and apply a pairwise logistic / RankNet loss on those pairs only. Never construct a
> pair involving a silent study.

This is exactly what your data supports — you know the *order* of two studies far more
reliably than you know either one's absolute label — and it sidesteps the
soft-target/binary-label mismatch that makes AUC-M awkward here. RankNet: Burges et
al., ICML 2005. **[Medium]** — the reasoning is sound and the ingredients are
published, but I found no paper running exactly this on report-weak-supervised
multi-label medical imaging, so treat the magnitude as unknown.

Three implementation traps, all **[High]**:
1. **Warm-start with BCE.** That is the entire premise of the ICLR 2022 paper.
2. **Batch composition.** With Fracture ≈ 7% prevalence and batch 32 you see ~2
   positives per batch, so most batches contribute no informative pairs. You need a
   label-aware sampler or a cross-batch memory of positives.
3. **Per-label monotone transforms are free to AUC and therefore cannot be the win.**
   If a "ranking objective" only re-scales your outputs, it does nothing.

**Expected value: +0.002 to +0.01 macro.** Real, but not your 0.05.

---

## 4. Q3 — Small and peripheral lesions, without a bigger encoder or more slices

### 4.1 The strongest empirical pattern in RSNA competitions: localise, then classify
Three consecutive RSNA Kaggle competitions were won by the same two-stage shape:

- **RSNA 2023 Abdominal Trauma, 1st place** (Nischay Dhankhar,
  `github.com/Nischaydnk/RSNA-2023-1st-place-solution`): 3D segmentation model
  produces organ masks → study-level crop from organ boundaries → 96 equidistant
  slices reshaped to (32, 3, H, W) 2.5D → CNN+RNN, all at 384×384. **[High]**
- **RSNA 2024 Lumbar Spine, 1st place**: 3D localisation of level-wise coordinates →
  classifier on multiview 2.5D crops (sagittal + axial stacks). **[High]**
- **RSNA 2022 Cervical Spine Fracture**: segmentation → per-vertebra crops → 2.5D
  sequence model. **[Medium]** — from memory, not re-verified today.

Knee-specific version, peer-reviewed: **Astuto, Flament, Namiri, Shah, Bharadwaj,
Link, Bucknor, Pedoia & Majumdar, "Automatic Deep Learning–assisted Detection and
Grading of Abnormalities in Knee MRI Studies", *Radiology: Artificial Intelligence*
3(3):e200165, 2021** — V-Net segmentation of cartilage / meniscus / bone marrow /
ACL, then a 3D CNN per tissue for severity grading. Same shape, same joint. **[High]**

You have no localiser. That is the single biggest structural difference between your
pipeline and every recent RSNA winner. **[High]** on the pattern, **[Medium]** that
it transfers here (the findings here are larger and more diffuse than a vertebral
fracture).

### 4.2 The zero-annotation version you can build this week
**AG-CNN** — Guan, Huang, Zhong, Zheng, Zheng & Yang, "Diagnose like a Radiologist:
Attention Guided Convolutional Neural Network for Thorax Disease Classification"
(arXiv:1801.09927; *Pattern Recognition Letters* 2019). Global branch → attention
heatmap → crop the discriminative region → local branch → fuse. On ChestX-ray14,
mean AUC over 14 labels:

| | global | local | **fusion** |
|---|---|---|---|
| ResNet-50 | 0.841 | 0.817 | **0.868** |
| DenseNet-121 | 0.840 | 0.810 | **0.871** |

Baselines: Wang et al. 0.738, Yao et al. 0.803, CheXNet 0.842. **[High]** — read
directly from Table I of the paper.

**+0.027 mean AUC on a 14-label medical task, from cropping to where the model was
already looking, with no extra annotation.** You already have attention pooling, so
the map is free. This is the highest evidence-to-effort ratio item in Section 4.

### 4.3 Feature pyramids for knee MRI specifically — exact numbers
**Dunnhofer, Martinel & Micheloni, "Improving MRI-based Knee Disorder Diagnosis with
Pyramidal Feature Details", MIDL 2021** (PMLR v143); journal version in *Computerized
Medical Imaging and Graphics* 2022. MRPyrNet = Feature Pyramid Network + Pyramidal
Detail Pooling, motivated explicitly by anomalies being *"localized in small-sized
knee regions"*. ROC-AUC, from their Tables 1 and 2:

| dataset / task | MRNet | **+MRPyrNet** | ELNet | **+MRPyrNet** |
|---|---|---|---|---|
| MRNet — ACL tear | 0.955 ±0.005 | **0.976 ±0.003** | 0.940 ±0.001 | **0.960 ±0.015** |
| MRNet — meniscal tear | 0.843 ±0.016 | **0.889 ±0.006** | 0.869 ±0.031 | **0.895 ±0.008** |
| kneeMRI — ACL | 0.902 ±0.005 | **0.914 ±0.004** | 0.873 ±0.020 | **0.900 ±0.016** |

Reported as +2.2% ACL over MRNet, +2.1% over ELNet, +5.5% and +2.9% meniscal.
**[High]** — extracted from the paper PDF. Code: `matteo-dunnhofer/MRPyrNet`.

**Meniscal tear is their biggest gain (+0.046) and Lateral Meniscus is your second
worst label.** That is the closest published match to your problem in this document.

### 4.4 Anti-aliased downsampling
- **Zhang, "Making Convolutional Networks Shift-Invariant Again", ICML 2019** —
  BlurPool. Adobe's `antialiased-cnns` is a drop-in.
- **Zou, Xiao, Yu & Lee, "Delving Deeper into Anti-aliasing in ConvNets", BMVC 2020**
  — content-adaptive low-pass filters.
- **Tsai, Cheng & Tai, "Knee Injury Detection using MRI with Efficiently-Layered
  Network (ELNet)", MIDL 2020** (PMLR v121) is the knee-specific instance: BlurPool
  plus multi-slice normalisation, far smaller than MRNet, single sequence, and
  competitive-to-better on ACL and meniscus. Code: `mxtsai/ELNet`. **[High]**

Caveat for you: **your encoder is a ViT.** DINOv2's patch-14 embedding is a stride-14
convolution — BlurPool has no clean drop-in there. But the aliasing is real and it
happens in two places you *can* fix:
1. **The resize into the network.** If you resize from native DICOM resolution to
   288 px with bilinear or nearest, you are aliasing mm-scale detail before the model
   ever sees it. Use an area/Lanczos filter with proper prefiltering. This is a
   one-line change and a common silent bug. **[Medium]** on payoff, **[High]** that
   it costs nothing.
2. **Slice-direction sampling.** Picking 24 of N slices by index is point-sampling a
   signal you have not prefiltered. Averaging or max-projecting within each bin is the
   anti-aliased version, and for thin findings max within bin is usually better than
   mean. **[Low]**

### 4.5 External localisation supervision — and it is explicitly allowed
The host has ruled on this (Po-Hao Chen, thread 733965, 14 days ago): datasets behind
*"a straightforward registration or click-through data-use agreement"* generally
satisfy the accessibility requirement, and *"readily accessible datasets with
non-commercial restrictions are not prohibited on that basis alone."* Datasets needing
IRB approval or negotiated agreements may not qualify. **[High]**

| dataset | what it gives you | fit |
|---|---|---|
| **fastMRI+** (Zhao et al., arXiv:2109.03812; *Scientific Data* 2022; `microsoft/fastmri-plus`) | **16,154 expert bounding boxes + 13 study-level labels over 22 pathology categories**, on **sagittal PD fat-saturated** knee | The best fit by a distance — same plane, same sequence family, ligament/meniscal/cartilage/osseous categories, and it is *localisation* supervision, which is what §4.1 needs |
| **MRNet** (Bien et al., *PLOS Medicine* 2018) | 1,370 studies, abnormal / ACL / meniscus, 3 planes | Clean pretraining for ACL + meniscus, your #2 and #3 worst |
| **SKM-TEA** (Desai et al., NeurIPS 2021 Datasets) | qDESS knee with segmentations **and** pathology boxes | Segmentation pretraining for a localiser |
| **OAI** | MOAKS readings: meniscal tears, BMLs, effusion-synovitis, cartilage grades | Matches 7 of your 12 labels, but multi-TB — impractical at 20 GB working disk |
| **kneeMRI** (Štajduhar et al. 2017) | 917 sagittal PD volumes, ACL 3-class | Small, freely downloadable |

Independent evidence this pays here: Yann Majewski (thread 735304), who reached 0.936
with a single-fold small ResNet — *"I did a little bit of label work, combined my
labels with some public dataset and it increased lb score by 0.015."* **[Medium]** —
one competitor's uncontrolled report, but it is the only direct measurement available.

### 4.6 The blunt physical check for Fracture
Your fixed 140 mm field may be clipping the evidence. Periarticular fractures sit at
the *edges* of a knee field: patella (anterior), tibial plateau and fibular head
(lateral/inferior), distal femoral metaphysis (superior). Community geometry for
comparison:

- Tom Aindow (53rd, 0.915): **392 px, 150 mm centre crop (0.383 mm/px), random bag of
  32 slices per study sampled across *all* series**.
- Dread Development (137th, 0.936–0.938): **64 slices, 140 mm crop, slice span
  0.06–0.94, 336 px**, later 80–96 slices and 384 px.

Two things stand out against your setup. First, **slice span and count, not in-plane
resolution** — Dread Development's 0.924→0.932 progression came from scoring more
windows per study, not from more pixels (§6.3). Second, **sampling across all series
rather than one series per arm**.

Also note Dread Development's span: 0.06–0.94 of the stack, i.e. deliberately keeping
almost everything. If your 24 slices are drawn from a narrower central span, you are
discarding the periphery — which is where "peripheral lesions" live, by definition.
**[Medium]**

### 4.7 Auxiliary objectives worth more than they cost
- **More report-derived labels than twelve.** Extract bone marrow oedema, chondromalacia
  grade, sprain grade, ACL mucoid degeneration, plica, chondral defect, cyst, PCL, LCL,
  post-operative status — 30–40 auxiliary heads. Zero extra images, denser gradient,
  and several of them are *the exact confounders* that corrupt your twelve (oedema vs
  contusion vs fracture; chondropathy vs OA). **[Medium]**
- **Report-embedding regression (CLIP-style auxiliary loss).** Instead of only
  compressing the report to 12 bits, add a head predicting a frozen multilingual
  sentence embedding of the report (LaBSE / multilingual-E5). Evidence: ConVIRT (Zhang
  et al., MLHC 2022), GLoRIA (Huang et al., ICCV 2021), and **CheXzero** (Tiu et al.,
  *Nature Biomedical Engineering* 2022), which matched radiologists on CheXpert
  pathologies *without any explicit labels*, learning only from report text. Handles
  the nine languages natively and bypasses your extraction bottleneck for the
  information the 12 bits throw away. **[Medium]** — strong in chest X-ray, unproven
  on multilingual knee MRI, and the text side is cheap (frozen encoder, precomputed).

---

## 5. Q4 — Semi-supervised and pseudo-labelling in this regime

### 5.1 You are not in a "noisy labels" regime. You are in a *positive-unlabeled with known, label-specific propensity* regime.
That is the correct textbook frame and it changes what tools apply.

- **Elkan & Noto, "Learning Classifiers from Only Positive and Unlabeled Data", KDD
  2008.** If positives are labelled with probability *c*, then
  `P(y=1|x) = P(s=1|x)/c`. **You have already measured c per label** — those are your
  mention rates (ACL 0.83, Effusion 0.77, Fracture 0.56, Synovitis 0.44, PF OA 0.33).
  Note the consequence: the *rescaling* is monotone and therefore AUC-invariant, so
  the payoff is entirely in the **training risk correction**, not in post-processing.
  **[High]**
- **Bekker & Davis, "Learning from positive and unlabeled data: a survey",
  *Machine Learning* 109, 2020**; and **Bekker, Robberechts & Davis, "Beyond the
  Selected Completely At Random Assumption for Learning from Positive and Unlabeled
  Data", ECML-PKDD 2019** (SAR-PU). Critical for you: the SCAR assumption (labelling
  independent of x) is **violated** here — radiologists mention findings preferentially
  when they are severe. The SAR framework models the propensity as a function of the
  instance, which is exactly your situation and exactly why your gap is systematic
  rather than random. **[High]**
- **du Plessis, Niu & Sugiyama**, non-negative PU risk (NeurIPS 2014 / ICML 2015) —
  the loss you would actually implement.

### 5.2 Loss functions built for missing multi-labels
- **Ridnik et al., "Asymmetric Loss for Multi-Label Classification", ICCV 2021** —
  decouples positive/negative focusing and adds probability shifting to discard likely
  *mislabelled* negatives. SOTA on MS-COCO / VOC / NUS-WIDE / Open Images. Closest
  off-the-shelf fit to "unmentioned ≠ negative". **[High]**
- **Zhang et al., "Simple and Robust Loss Design for Multi-Label Learning with Missing
  Labels", arXiv:2112.07368** — **Hill loss** (re-weights negatives to blunt false
  negatives) and **SPLC** (self-paced loss correction: promote high-confidence
  unobserved cells to positive during training, from a maximum-likelihood criterion
  under an approximate missing-label distribution). Reported **mAP gain up to 3.43%**.
  Code: `xinyu1205/robust-loss-mlml`. **[High]** on the published number, **[Medium]**
  on transfer.
- **Cole, Mac Aodha, Lorieul, Perona, Morris & Jojic, "Multi-Label Learning from Single
  Positive Labels", CVPR 2021** — ROLE, which learns the unobserved labels jointly with
  the model, plus **expected-positive regularization** constraining the expected number
  of positives. EPR is the *principled* version of your rank-sharpening: it is a soft
  constraint in the loss rather than a hard transform of the targets, and it uses a
  prevalence estimate you can set correctly. Code:
  `elijahcole/single-positive-multi-label`. **[High]**
- **Durand, Mehrasa & Mori, "Learning a Deep ConvNet for Multi-Label Classification
  with Partial Labels", CVPR 2019** — partial-BCE normalised by the observed label
  proportion, plus curriculum label imputation.

### 5.3 Using the 58 clean labels to correct the noisy ones
- **Hendrycks, Mazeika, Wilson & Gimpel, "Using Trusted Data to Train Deep Networks on
  Labels Corrupted by Severe Noise", NeurIPS 2018** — **Gold Loss Correction**: estimate
  the noise transition matrix from a small trusted set, then train corrected on the
  noisy set. Code: `mmazeika/glc`. This is the literal name for what you have (58 gold
  + 4,349 noisy). **[High]** on the method; **[Medium]** on 58 studies being enough —
  each label needs enough gold positives to estimate its 2×2, and your rare labels
  won't have them. Use it for the well-populated labels; fall back to the measured
  mention rates for the rest.
- **Northcutt, Jiang & Chuang, "Confident Learning: Estimating Uncertainty in Dataset
  Labels", *JAIR* 70, 2021** — `cleanlab`. Works **from out-of-sample predicted
  probabilities**, which you already have (your OOF matrix), to estimate the joint
  distribution of noisy and true labels and flag likely errors. Zero new training
  required to get the first answer. **[High]**

### 5.4 Does self-training reinforce its own errors? What the evidence says
- **It works when noise is injected into the student**: Xie, Luong, Hovy & Le, "Self-training
  with Noisy Student improves ImageNet classification", CVPR 2020 — 88.4% top-1. The
  student must be noised (dropout, stochastic depth, augmentation) or the loop degenerates.
  **[High]**
- **It fails via confirmation bias when it isn't**: Arazo, Ortego, Albert, O'Connor &
  McGuinness, "Pseudo-Labeling and Confirmation Bias in Deep Semi-Supervised Learning",
  IJCNN 2020 — and mixup plus label-noise regularisation mitigates it. **[High]**
- Disagreement-based guards: co-teaching (Han et al., NeurIPS 2018), DivideMix (Li,
  Socher & Hoi, ICLR 2020), ELR (Liu et al., NeurIPS 2020).
- Self-supervised pretraining as the label-free alternative: **Azizi et al., "Robust and
  data-efficient generalization of self-supervised machine learning for diagnostic
  imaging", *Nature Biomedical Engineering* 2023 (REMEDIS)** — up to **11.5% relative
  improvement** in-distribution over a strong supervised baseline, and matching
  supervised baselines with **1–33%** of the retraining data across six imaging domains.
  You have ~24,371 series of unlabelled pixels sitting there. **[High]** on the paper,
  **[Low]** that you can afford a useful MIM run inside 30 T4-hours/week.

### 5.5 The one recipe with direct in-competition evidence
Everything above is adjacent-domain. The directly-measured recipe for *this* dataset is
§1.4's: **selective, prior-driven imputation of silent cells only, chosen by a
pre-registered rule, never overriding an explicit statement**. Targeted +0.0093 macro
vs gold; blanket −0.0068 versus targeted; oracle-selected still −0.0028 versus
targeted. **[High]**

Your four guards, all cheap:
1. Impute with **out-of-fold** predictions only — you already have them, and it makes
   the imputation honest by construction.
2. Never override an explicit affirmation or negation.
3. Impute only where you have *measured* that silence is uninformative.
4. Re-derive, retrain once, and check on the 58 — then stop. One EM round, not ten.

---

## 6. Q5 — Validation design with 58 clean labels

### 6.1 How coarse the 58-study ruler really is
Hanley–McNeil standard errors, computed for this gold set (mean 4.14 positives/study
over 12 labels ⇒ ~34.5% average per-label positive rate ⇒ ~20 pos / 38 neg for a
typical label):

| true AUC | 20 pos / 38 neg | 10 / 48 | 5 / 53 |
|---|---|---|---|
| 0.65 | ±0.154 | ±0.199 | ±0.273 |
| 0.70 | ±0.148 | ±0.194 | ±0.267 |
| 0.80 | ±0.129 | ±0.173 | ±0.240 |
| 0.90 | ±0.096 | ±0.132 | ±0.184 |

(95% half-widths.) Macro over 12 labels: **±0.037** if the twelve were independent,
**±0.095** at between-label correlation 0.5. **[High]** — computed, formula from Hanley
& McNeil, *Radiology* 1982.

This corroborates the forum's practical rule: *"On it, differences below roughly 0.02
macro are not measurable. We have had three separate readings from this ruler
overturned by the leaderboard"* (thread 733932). **[High]**

**Conclusion: use the 58 to estimate parameters, never to select models.** Parameters
with 1–2 degrees of freedom (a severity threshold, a mention rate, a prevalence prior)
are fine. Anything with 9 or 108 degrees of freedom is not.

Paired comparison helps but not enough: for two models scored on the same 58 studies,
SE(difference) = SE × √(2(1−ρ)). At ρ = 0.9 that is 0.45× — a detectable macro
difference of roughly 0.03–0.04. Still far above the effects you are chasing. Use
DeLong et al., *Biometrics* 1988 for the paired test rather than comparing two
marginal CIs. **[High]**

### 6.2 The experiment that decides whether your validation has been lying — run this first
Your +0.077 internal-to-LB gap has **two** candidate causes and you have attributed
100% of it to one of them:

- **(a) label semantics** — internal is scored against report-derived labels, the LB
  against radiologists. This is your stated explanation.
- **(b) fold design** — you group folds by scanner fingerprint ∪ duplicate report text
  (117 groups). The test set is very unlikely to be site-held-out; it is 19 sites and
  almost certainly a study-level split, in which case **the leaderboard still contains
  the site signal that you deliberately removed from your validation.**

Measured size of (b): a competitor's metadata-only probe (Oleksii Zhukov, thread
733517) scored **0.6516 macro under random folds and 0.5981 under scanner-grouped
folds — a gap of 0.0534 from site memorisation alone**, on metadata with no pixels.
Your own note that series composition alone reaches 0.590 matches their 0.5954 almost
exactly, which is a nice independent confirmation that your metadata finding was right.
But the corollary is the part you may have missed: **grouping folds removes 0.05 from
your CV that the leaderboard is still paying out.** **[High]** on Zhukov's numbers,
**[Medium]** on the inference about the test split.

Supporting datapoint: Tim Krige (thread 735304) reports *"OOF AUC = LB AUC within
noise, 0.92"*, and tennogh reports *"OOF pseudo-labels have been pretty well correlated
with LB."* People whose CV tracks the LB exist. Yours is off by 0.077.

**The experiment**: score your existing blend three ways — (1) grouped-fold OOF
[you have this: 0.8034], (2) **random-fold OOF** [one extra CV run], (3) the LB
[you have this: 0.880]. Then (2)−(1) is the fold-design component and (3)−(2) is the
label-semantics component. Costs one CV run, zero submissions, and it tells you
whether six weeks of model selection has been reading the right instrument.
**[High]** that this is decisive; it is the highest-value single item in this
document after §1.

A caution I want on the record: if it turns out that (b) is most of the gap, the
implication is *not* "go exploit the site leak". It is that your grouped CV is a
**pessimistic and differently-shaped** estimator, and you should select models on
something that matches the test distribution while knowing that a site-shortcut model
will rank worse on the private split if RSNA held sites out. You will not know which
until the private LB. Given the host says the data spans 16–19 sites and the split is
not described as site-held-out, a study-level split is the base case.

### 6.3 Other uses of the clean set, and what else to validate on
1. **Tucker Arrants' teacher-vs-student check** (11th place, thread 735826): *"Check to
   see how your label extractor performs relative to the 58 provided labels. Then check
   how your image model performs on them. If your image model is not beating the label
   extractor 'teacher', there is likely modeling headroom. If your image model is
   beating the label extractor by a large margin, the quality of the labels might be
   holding the image model back."* Your extractor is at 0.893 on the 58. **You have not
   reported your image model's number on the 58.** That single number, which you can
   compute in minutes, tells you which of Sections 1 and 4 to spend the six weeks on.
   **[High]** — it is a free diagnostic.
2. **Confident-subset evaluation.** Per label, evaluate only on studies where the report
   *explicitly affirms* or *explicitly negates*, dropping the silent ones. Biased
   optimistic, but *stably* biased — so it ranks candidates better than the full noisy
   set does. Free if your extractor already emits the three-way state; §1.5 says it
   should.
3. **Enlarge the clean set yourself.** This is the highest-leverage data investment
   available and nobody is doing it. The 58 are an *enriched* sample (every study has
   ≥1 positive). A stratified 200–300-study read focused only on your four threshold-heavy
   labels — a single-label yes/no per study against the host's published criteria — is a
   weekend, and it converts your ±0.15 per-label ruler into something near ±0.06.
4. **Coverage is a validation axis you haven't measured.** Dread Development, same
   weights, varying only how much of each study is scored at inference: **42 windows →
   0.924; 62 windows → 0.927; more → 0.930; another config → 0.932**. That is +0.008 LB
   from inference-time coverage with no retraining. You have TTA built and never
   measured. Measure it out of fold, then measure coverage separately from augmentation
   — they are different levers and the coverage one appears to be the bigger. **[High]**
5. **The LB is an instrument; use it deliberately.** ~5 submissions/day × 6 weeks ≈ 200.
   One pre-registered change per submission, and keep the gap-to-internal as a tracked
   series rather than a constant.

---

## 7. Doors you closed too early

| door | my verdict |
|---|---|
| **Better report labels** — "mine tie the best public table (0.893 vs 58 gold); rank-blending four public sources is flat 0.8915–0.8930" | **Closed at the wrong hinge, and this is the big one.** You optimised *agreement* with a key everyone derives the same way. All four public sources share the same failure mode, so of course blending them is flat. The gold criteria are **severity- and acuity-thresholded** with "on the fence = negative", and your four worst labels are the four most thresholded. You measured recall and not precision; the one published hand-audit puts report-positive precision at **73.1%**. A comparable pipeline gets Fracture 0.848 where you get 0.650. **Reopen.** **[High]** |
| **Bigger/different encoders** — DINOv2-s 0.781, ConvNeXt-s 0.772, SE-ResNeXt 0.772, CoAtNet 0.793@fold0 | **Architecture: genuinely closed.** Corroborated independently — a competitor measured DINOv2-S → DINOv2-B as **+0.0011 against a 0.0020 noise floor**, and another found DINOv2-small did *not* beat a ResNet34 control. **Pretraining corpus: never opened.** Every model you tested carries natural-image pretraining. **RadImageNet** (Mei et al., *Radiology: AI* 2022) reports **ACL tear AUC 0.97±0.03 vs ImageNet 0.91±0.08, and meniscal tear 0.96±0.02 vs 0.92±0.06 (P<.001)** — +4.8% and +4.5%, on exactly your two problem structures. Also **RAD-DINO** (`microsoft/rad-dino`, ViT-B/14 from dinov2-base on 882,775 radiographs) — architecturally a drop-in. **Partly reopen.** **[High]** on RadImageNet's published numbers; **[Medium]** that they survive at your data scale (RadImageNet's advantage is largest on small datasets). |
| ↳ **CoAtNet specifically** | You rejected it on an 11×-cost fold-0 number. By your own calibration fold-0 runs ~+0.02 optimistic, so 0.793@fold0 ≈ 0.773 pooled — correctly rejected on your evidence. But note the public 0.936–0.938 single-model checkpoint is **a CoAtNet at 384 px**. The difference is unlikely to be the architecture; it is more likely the 64–96 slices, the 0.06–0.94 span, and the label key. Don't reopen CoAtNet; do reopen the *configuration* it runs at. **[Medium]** |
| **More training (16 vs 8 epochs): 0.778 vs 0.781** | Closed **as stated**. But "more epochs at a fixed recipe" is not "more training" — EMA, stochastic depth, layer-wise LR decay and stronger augmentation were not varied jointly. One forum datapoint that supports revisiting: *"some pre training on the encoder and training longer with more regularization helped to reach 0.936"* (Yann Majewski). Also settled: **SWA is a null here** — 0.9167 vs 0.9150 on one team's gold-58, and 0.938 vs 0.937 on the LB across six pairs. **[Medium]** |
| **Class weighting by inverse positive rate** | Correctly closed, and the theory says it had to be: **AUC is invariant to class prior**, so reweighting positives mostly moves calibration, which the metric cannot see. But you tested *class* weighting, not *task* weighting. Up-weighting the hard labels (Fracture, Lateral Meniscus) in a 12-head shared trunk reallocates representation capacity, which is a different mechanism — GradNorm (Chen et al., ICML 2018), uncertainty weighting (Kendall et al., CVPR 2018), PCGrad (Yu et al., NeurIPS 2020). Or simply **train a dedicated model for the two worst labels**; the metric is a mean of twelve independent rankings, so nothing stops you. **Partly reopen.** **[Medium]** |
| **T1 specialist (0.745 alone, +0.0002 to the blend)** | Closed on the wrong axis. The question is not "a different sequence" but "the *right* sequence per label". The host's own overview says fluid-sensitive fat-suppressed sequences are *"central to detecting most abnormalities"*. Fracture, contusion, effusion and synovitis live on STIR/PD-FS; T1 is the sequence they show up on *worst*. And `train_series.csv` already gives you `Fluid_Sensitive`, `Fat_Suppression`, `Anatomical_Plane` for free. **Per-label sequence routing was never tested.** **Reopen.** **[Medium]** |
| **Per-label blend weights (+0.0005)** | Closed correctly **within the linear, same-label family**. The cross-label family (§2a) is untested and is where Fracture borrows from Contusion. **Partly reopen.** **[Medium]** |
| **Metadata shortcut (0.590 macro)** | **Genuinely closed**, and independently confirmed: Zhukov got 0.5954 from series composition and 0.5981 from full DICOM headers under grouped folds. Your number and theirs agree to three decimals. Leave it. **[High]** |
| **TPUs — four OOM attempts under XLA** | Worth one more hour, not four. XLA OOM is almost always (i) dynamic shapes forcing recompilation — pad every batch to fixed shape, (ii) per-core batch too large — TPU v3-8 is 8 cores × 16 GB, so divide by 8, (iii) fp32 — force bf16, (iv) the host-side input pipeline, not the device. Kaggle's TPU quota is **separate from your 30 GPU-hours**, so this is pure additional compute in the last six weeks. **[Medium]** |

---

## 8. Q6 — This competition, September 2026 and later

Everything below was read on 2026-09-11 from the Kaggle forum and leaderboard.

**Scores and shape of the board.** 1st 0.955, 10th 0.952, 50th 0.946, ~3,447 teams.
Tony Li (thread 735767) noted #1 was ~0.951 at 24 days in and publicly shared solutions
were already ~0.92; forum guesses for the final ceiling cluster at 0.96–0.975 public,
with Tim Krige predicting *"private LB >0.94 would be gold. Winner 0.96"* and expecting
public-LB overfitting. PC Jimmmy expects *"a huge shakeup and lots of over fit models"*.

**What teams above 0.90 are doing that isn't forking a checkpoint** (§0's table plus):
1. **Single models, not ensembles.** Repeatedly, from people in the top 20.
2. **Labels.** Named as the bottleneck by the 11th-, 39th-, 41st- and 53rd-placed
   posters and by the highest-voted technical thread.
3. **Image geometry, slice span and inference coverage.** 224 px is enough for 0.934;
   392 px/150 mm and 64–96 slices/140 mm both appear near the top. Coverage at
   inference is worth +0.008 on fixed weights.
4. **Efficiency.** There is a first-ever efficiency prize, and the current #1 says they
   built small deliberately for it and then went up. Jack reports **0.930 in 46 minutes**.

**Public checkpoints exist and are moving the board.** "Raptor" weights (thread 737696,
Dread Development) were released as Kaggle datasets — ~1,900 downloads in a week, a
single un-blended checkpoint at 0.936–0.938, and the author says *"I watched the entire
board shift"* after the last drop. You said you will not mount other competitors'
checkpoints, and I'm not suggesting you do — but this is why 0.880 sits at rank 2,133,
and the **configuration** is public and free to use: 64 slices / 140 mm / span 0.06–0.94
/ 336 px, later 80–96 slices and 384 px, CoAtNet, single run with a small fully-labelled
holdout for checkpoint selection, **no fold ensembling**.

**Two host rulings that change what is allowed** (both **[High]**, both from the host
account, thread 733965):
- **Commercial LLM APIs are permitted** for deriving labels from reports. *"You can use
  LLM API, such as those from OpenAI, to read the reports to generate the labels."*
- **Click-through-DUA public datasets are not prohibited**, non-commercial licences
  included. MRNet / fastMRI+ / SKM-TEA / OAI all clear the accessibility bar; datasets
  needing IRB or negotiated agreements may not. Winners must still publish weights as a
  public Kaggle dataset (Section 2.8), and team-specific licence obligations remain yours.

**Facts about the ground truth worth having** (host, thread 733826): labels were assigned
**from the images, not the reports**; where report and image disagree the **image label is
authoritative**; a negative means *annotated as absent*, not *unannotated*; and **bilateral
studies do exist under one StudyInstanceUID**, with report text or DICOM metadata adjusted
so you can disambiguate. That last one is a laterality trap given your mirror-everything-to-left
normalisation.

**Unanswered forum question worth watching**: thread 737155 asks whether Synovitis was
scored via effusion-related surrogates (MOAKS-style effusion-synovitis) or only on explicit
synovial thickening. No host reply yet. Given synovitis is 84% "not addressed" in reports
and yet present in 27/58 gold studies, the answer would be worth a lot.

---

## 9. What I'd do with six weeks

**Week 1 — measurement only, no training.**
1. Score your image model on the 58 gold. Compare to your extractor's 0.893. (§6.3.1)
2. Per-label 2×2 of your key vs the 58 gold — precision as well as recall. (§1.5.1)
3. Re-run your existing blend under **random** folds. Decompose the 0.077. (§6.2)
4. Read the `rank-sharpen to gold prevalence` code and check what prior it uses. (§1.3)
5. Measure the coverage/TTA lever out of fold — slices per study and windows per study
   as separate axes. (§6.3.4)

Five cheap answers. Any one of them could redirect the other five weeks.

**Weeks 2–3 — labels.** Re-extract with grade/acuity/surface-contact as structured
fields and the host's thresholds applied separately and tuned on the 58. Three-state
silence. Selective imputation by the pre-registered rule. Retrain **one** arm on the new
key and compare paired against the same arm on the old key. (§1.5, §5.5)

**Weeks 3–4 — what the model sees.** Widen the slice span and raise slice count before
raising resolution. Sample across all series rather than one per arm. Per-label sequence
routing using the free `Fluid_Sensitive` / `Fat_Suppression` columns. Check the 140 mm
crop against fracture locations. Then attention-guided re-crop (AG-CNN), which is the
best evidence-per-hour item in this whole document. (§4.2, §4.6, §7)

**Week 5 — one structural bet, chosen by the Week 1 results.** Either MRPyrNet-style
pyramidal detail on the meniscus arm (§4.3), or a fastMRI+-supervised localiser feeding
crops (§4.5), or RadImageNet/RAD-DINO pretraining (§7) — and if you take that last one,
read `preprocessor_config.json` for the normalisation constants rather than assuming
ImageNet's; a competitor lost an 11-hour run to exactly that and nearly published the
wrong conclusion from it.

**Week 6 — combine and freeze.** Cross-label stacking (§2a), Caruana-with-replacement
(§2b), one look at the Su–Liu covariance-aware weights (§2c). Budget: +0.003. Choose two
final submissions with different failure modes, given the shakeup everyone expects.

**Not on the list:** more arms, bigger encoders, more epochs at the same recipe,
class weighting, higher resolution before higher coverage.

---

## 10. Sources

**This competition** (all read 2026-09-11; Kaggle forum content is participant-written
and unverified except where the host account is named)
- Competition, leaderboard and rules — https://www.kaggle.com/competitions/rsna-knee-abnormality-detection
- Host, "Knee Abnormality Detection AI Challenge Overview" (label criteria) — discussion/733343
- Host, "Use of Commercially Hosted LLMs" (LLM + external-data rulings) — discussion/733965
- Cho Royou, "Possible inconsistencies between MRI reports and provided labels" + host reply — discussion/733826
- stevenleehans, "'Not addressed' is a label too" — discussion/733932
- stevenleehans, "Scaling the encoder bought us nothing (+0.0011)" — discussion/735154
- Oleksii Zhukov, "0.932 LB within one day. Tested for DICOM metadata shortcut" — discussion/733517
- roy214, "Best single-model score" — discussion/735304
- Oscar Yáñez Feijóo, "What is the real bottleneck now" — discussion/735826
- Dread Development, "RSNA Raptor Weights" — discussion/737696
- Tony Li, "What Could the Final Ceiling Be for RSNA 2026?" — discussion/735767
- Fernando Faria, "Rules clarification: external knee-MRI datasets…" — discussion/733652
- Beyonder, "Annotation criteria question: Synovitis and Effusion" (unanswered) — discussion/737155
- RSNA challenge page — https://www.rsna.org/artificial-intelligence/ai-image-challenge/knee-mri-ai-challenge

**Ensembling**
- Caruana, Niculescu-Mizil, Crew & Ksikes, "Ensemble Selection from Libraries of Models", ICML 2004 — https://www.cs.cornell.edu/~alexn/papers/shotgun.icml04.revised.rev2.pdf
- Caruana, Munson & Niculescu-Mizil, "Getting the Most Out of Ensemble Selection", ICDM 2006 — http://www.niculescu-mizil.org/papers/enssel_most_long.pdf
- Su & Liu, "Linear combinations of multiple diagnostic markers", *JASA* 88(424), 1993
- Pepe, Cai & Longton, "Combining predictors for classification using the area under the ROC curve", *Biometrics* 62, 2006
- Brown, Wyatt, Harris & Yao, "Diversity creation methods: a survey and categorisation", *Information Fusion* 6(1), 2005
- Kuncheva & Whitaker, "Measures of diversity in classifier ensembles", *Machine Learning* 51, 2003
- Liu & Yao, "Ensemble learning via negative correlation", *Neural Networks* 12(10), 1999
- Read, Pfahringer, Holmes & Frank, "Classifier chains for multi-label classification", *Machine Learning* 85, 2011
- Chen, Li et al., "Label Co-Occurrence Learning With GCNs for Multi-Label Chest X-Ray Image Classification", *IEEE JBHI* 24(8), 2020

**AUC / ranking objectives**
- Yuan, Yan, Sonka & Yang, "Large-scale Robust Deep AUC Maximization", ICCV 2021 — https://arxiv.org/abs/2012.03173 · code https://github.com/Optimization-AI/ICCV2021_DeepAUC
- Yuan, Guo, Xu, Ying & Yang, "Compositional Training for End-to-End Deep AUC Maximization", ICLR 2022 — https://openreview.net/forum?id=gPvB4pdu_Z
- LibAUC — https://libauc.org · multi-label CheXpert example: https://github.com/Optimization-AI/LibAUC
- Yang & Ying, "AUC Maximization in the Era of Big Data and AI: A Survey", *ACM CSUR* 2022
- Burges et al., "Learning to Rank using Gradient Descent" (RankNet), ICML 2005

**Small / peripheral lesions, knee MRI**
- Dunnhofer, Martinel & Micheloni, "Improving MRI-based Knee Disorder Diagnosis with Pyramidal Feature Details", MIDL 2021 — https://proceedings.mlr.press/v143/dunnhofer21a.html · code https://github.com/matteo-dunnhofer/MRPyrNet
- Tsai, Cheng & Tai, "Knee Injury Detection using MRI with Efficiently-Layered Network (ELNet)", MIDL 2020 — http://proceedings.mlr.press/v121/tsai20a/tsai20a.pdf · code https://github.com/mxtsai/ELNet
- Zhang, "Making Convolutional Networks Shift-Invariant Again", ICML 2019 — https://github.com/adobe/antialiased-cnns
- Zou, Xiao, Yu & Lee, "Delving Deeper into Anti-aliasing in ConvNets", BMVC 2020
- Guan et al., "Diagnose like a Radiologist: Attention Guided CNN for Thorax Disease Classification", arXiv:1801.09927 / *Pattern Recognition Letters* 2019
- Astuto et al., "Automatic Deep Learning–assisted Detection and Grading of Abnormalities in Knee MRI Studies", *Radiology: AI* 3(3):e200165, 2021 — https://doi.org/10.1148/ryai.2021200165
- Bien et al., "Deep-learning-assisted diagnosis for knee MR imaging (MRNet)", *PLOS Medicine* 15(11), 2018
- RSNA 2023 Abdominal Trauma 1st place — https://github.com/Nischaydnk/RSNA-2023-1st-place-solution
- RSNA 2024 Lumbar Spine 1st place — https://www.kaggle.com/competitions/rsna-2024-lumbar-spine-degenerative-classification/writeups/avengers-1st-place-solution

**Pretraining corpora and external data**
- Mei et al., "RadImageNet: An Open Radiologic Deep Learning Research Dataset for Effective Transfer Learning", *Radiology: AI* 2022 — https://pubs.rsna.org/doi/10.1148/ryai.210315 · https://github.com/BMEII-AI/RadImageNet
- Azizi et al., "Robust and data-efficient generalization of self-supervised ML for diagnostic imaging" (REMEDIS), *Nature Biomedical Engineering* 2023 — https://www.nature.com/articles/s41551-023-01049-7
- Zhao et al., "fastMRI+: Clinical Pathology Annotations for Knee and Brain…", arXiv:2109.03812 / *Scientific Data* 2022 — https://github.com/microsoft/fastmri-plus
- Desai et al., "SKM-TEA", NeurIPS 2021 Datasets & Benchmarks
- Tiu et al., "Expert-level detection of pathologies from unannotated chest X-ray images via self-supervised learning" (CheXzero), *Nature Biomedical Engineering* 2022
- Zhang et al., "Contrastive Learning of Medical Visual Representations from Paired Images and Text" (ConVIRT), MLHC 2022; Huang et al., "GLoRIA", ICCV 2021

**Weak / missing / noisy labels**
- Elkan & Noto, "Learning classifiers from only positive and unlabeled data", KDD 2008
- Bekker & Davis, "Learning from positive and unlabeled data: a survey", *Machine Learning* 109, 2020 — https://arxiv.org/abs/1811.04820
- Bekker, Robberechts & Davis, "Beyond the SCAR Assumption for Learning from Positive and Unlabeled Data", ECML-PKDD 2019 — https://arxiv.org/abs/1809.03207
- Ridnik et al., "Asymmetric Loss for Multi-Label Classification", ICCV 2021 — https://arxiv.org/abs/2009.14119
- Zhang et al., "Simple and Robust Loss Design for Multi-Label Learning with Missing Labels" (Hill, SPLC), arXiv:2112.07368 — https://github.com/xinyu1205/robust-loss-mlml
- Cole et al., "Multi-Label Learning from Single Positive Labels", CVPR 2021 — https://github.com/elijahcole/single-positive-multi-label
- Durand, Mehrasa & Mori, "Learning a Deep ConvNet for Multi-Label Classification with Partial Labels", CVPR 2019
- Hendrycks, Mazeika, Wilson & Gimpel, "Using Trusted Data to Train Deep Networks on Labels Corrupted by Severe Noise", NeurIPS 2018 — https://arxiv.org/abs/1802.05300 · https://github.com/mmazeika/glc
- Northcutt, Jiang & Chuang, "Confident Learning: Estimating Uncertainty in Dataset Labels", *JAIR* 70, 2021 — https://arxiv.org/abs/1911.00068 · cleanlab
- Xie, Luong, Hovy & Le, "Self-training with Noisy Student improves ImageNet classification", CVPR 2020
- Arazo et al., "Pseudo-Labeling and Confirmation Bias in Deep Semi-Supervised Learning", IJCNN 2020
- Han et al., "Co-teaching", NeurIPS 2018; Li, Socher & Hoi, "DivideMix", ICLR 2020; Liu et al., "Early-Learning Regularization", NeurIPS 2020
- Menon, van Rooyen, Ong & Williamson, "Learning from Corrupted Binary Labels via Class-Probability Estimation", ICML 2015 — https://proceedings.mlr.press/v37/menon15.pdf (BER and AUC optimisation from corrupted labels share the clean-label minimiser under class-conditional noise — the assumption that fails here)
- Menon, van Rooyen & Natarajan, "Learning from binary labels with instance-dependent noise", *Machine Learning* 107, 2018

**Multi-task weighting**
- Chen et al., "GradNorm", ICML 2018; Kendall, Gal & Cipolla, "Multi-Task Learning Using Uncertainty to Weigh Losses", CVPR 2018; Yu et al., "Gradient Surgery for Multi-Task Learning" (PCGrad), NeurIPS 2020

**Statistics**
- Hanley & McNeil, "The meaning and use of the area under a ROC curve", *Radiology* 143, 1982
- DeLong, DeLong & Clarke-Pearson, "Comparing the areas under two or more correlated ROC curves", *Biometrics* 44, 1988
