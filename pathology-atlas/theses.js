window.THESIS_LEADS = [
  {
    rank: "First choice · confirm record linkage",
    title: "From diagnosis to an EGFR result at RMLIMS",
    topics: ["cytology", "egfr"],
    intersection: "lung|egfr|cytology|quality",
    question: "Among consecutive patients newly diagnosed with advanced lung adenocarcinoma who meet local EGFR testing criteria, how many receive an interpretable result before the first systemic treatment decision?",
    endpoint: "Start at diagnosis. Link each patient to the first order, specimen, assay, issued report and treatment decision. Count patients with no order, tissue exhaustion, technical failure, external testing and unknown follow-up separately. For each repeat, record the specimen used, yield and time to a result.",
    feasibility: "Check that pathology and oncology records can be linked to the molecular register for consecutive patients. If treatment decision dates are unavailable, restrict the endpoint to laboratory reportability. Confirm the number of eligible patients and failed attempts before planning predictor analyses.",
    evidence: "A broader clinical search found 1,174 candidate citations. Only 77 appeared in the original atlas. An RMLIMS study used immunostaining on cell blocks, AIIMS studied EGFR testing in pleural supernatant, and a 1,410-request series examined inadequacy. The local contribution would be to measure when eligible patients lose access to a result and which repeat specimens recover one.",
    sources: [["30745733", "RMLIMS cell-block study"], ["38704351", "AIIMS supernatant study"], ["23207445", "Consecutive requests"], ["31312281", "Lucknow PCR comparison"]]
  },
  {
    rank: "Alternative · assay access required",
    title: "MLH1 methylation reflex testing after endometrial MMR IHC",
    topics: ["endometrial", "msp"],
    intersection: "endometrial|msi|msp",
    question: "In consecutive endometrial carcinomas with MLH1/PMS2 loss, how often does reflex MLH1 promoter methylation testing yield an interpretable result and change the recommended next step in Lynch syndrome evaluation?",
    endpoint: "Reportability, methylated and unmethylated proportions, and completion and timing of referral among patients with a result supporting further assessment.",
    feasibility: "Check annual case numbers, the availability of four-protein MMR IHC records, a validated local or partner methylation assay, and access to referral records. Tumor methylation results alone cannot establish Lynch syndrome status.",
    evidence: "Indian clinical work already uses this pathway. The defensible question is the yield and completion of the local workflow.",
    sources: [["https://pmc.ncbi.nlm.nih.gov/articles/PMC13619807/", "Indian implementation cohort"], ["24323032", "Population-based triage study"], ["37663290", "Endometrial testing comparison"]]
  },
  {
    rank: "Alternative · sequencing access required",
    title: "Diagnostic yield after negative or equivocal IDH1 R132H IHC",
    topics: ["glioma", "idh"],
    intersection: "glioma|idh|quality",
    question: "In adult diffuse gliomas for which further IDH testing is indicated after negative or equivocal R132H staining, how many additional variants can a defined FFPE hotspot panel resolve against a sequencing comparator?",
    endpoint: "Incremental molecular resolution, with assay failures and panel coverage reported explicitly. Sequence the eligible study set where feasible to avoid verifying positives only.",
    feasibility: "Confirm archived tissue, enough eligible cases, panel coverage of relevant IDH1 and IDH2 variants, and a sequencing partner. This question depends heavily on the number of informative cases.",
    evidence: "RMLIMS already studied R132H allele-specific qPCR and cfDNA. A Western Indian cohort also evaluated hotspot PCR. The possible contribution is local workflow performance with an orthogonal comparator.",
    sources: [["36974551", "RMLIMS IDH1 qPCR study"], ["40705285", "Western India cohort"], ["24889502", "FFPE hotspot PCR validation"]]
  }
];
