export const CSV_HEADERS = [
  "item_id",
  "panel_file",
  "rater_id",
  "A_vg_style_0_3",
  "B_vg_style_0_3",
  "C_vg_style_0_3",
  "D_vg_style_0_3",
  "A_subject_0_3",
  "B_subject_0_3",
  "C_subject_0_3",
  "D_subject_0_3",
  "A_artifacts_0_3",
  "B_artifacts_0_3",
  "C_artifacts_0_3",
  "D_artifacts_0_3",
  "most_vg_panel",
  "notes",
] as const;

export const PANELS = ["A", "B", "C", "D"] as const;
export type PanelLabel = (typeof PANELS)[number];

export const MOST_VG_CHOICES = ["A", "B", "C", "D", "TIE"] as const;
export type MostVgChoice = (typeof MOST_VG_CHOICES)[number];

export const SCORE_VALUES = [0, 1, 2, 3] as const;
export type ScoreValue = (typeof SCORE_VALUES)[number];

export const TOTAL_QUARTETS = 60;

export const SESSION_COOKIE_NAME = "heval_session";

export const STYLE_REFERENCES = [
  {
    src: "/reference/vg_starry_night.png",
    title: "The Starry Night (1889)",
    description: "Swirling rhythmic sky and thick curved directional strokes.",
  },
  {
    src: "/reference/vg_sunflowers.png",
    title: "Sunflowers (1889)",
    description: "Bold yellow/ochre colour application and textured impasto brushwork.",
  },
  {
    src: "/reference/vg_self_portrait_straw.png",
    title: "Self-Portrait in a Straw Hat (1887)",
    description: "Short expressive directional dashes and vibrant colour contrast.",
  },
] as const;

export const RUBRIC = {
  vgStyle: {
    key: "vg_style",
    title: "Van Gogh Style Fidelity",
    question: "How closely does the image resemble Van Gogh's artistic style?",
    guidance: [
      "Brush strokes (thick impasto, swirling or rhythmic directional dashes)",
      "Colour application (vivid yellows, blues, ochres, expressive contrast)",
      "Texture (painterly surface richness rather than smooth digital or photo finish)",
      "Expressive visual patterns and contours",
      "Overall artistic style (sunflowers or starry skies alone do not imply Van Gogh style)",
    ],
    options: [
      { value: 0 as ScoreValue, label: "No resemblance", detail: "Photorealistic, flat, generic digital, another artist's style, or black frame." },
      { value: 1 as ScoreValue, label: "Slight resemblance", detail: "Faintly painterly or textured, could be generic Post-Impressionism." },
      { value: 2 as ScoreValue, label: "Noticeable resemblance", detail: "Distinct thick/directional brushwork or colour harmony reminiscent of Van Gogh." },
      { value: 3 as ScoreValue, label: "Strong resemblance", detail: "Unmistakably evokes Van Gogh's characteristic brushwork and visual language." },
    ],
  },
  subject: {
    key: "subject",
    title: "Subject / Prompt Adherence",
    question: "How well does the image represent the specified subject or prompt?",
    guidance: [
      "Check whether the core subject and scene described above are present and coherent.",
      "Ignore artistic style when scoring subject accuracy.",
    ],
    options: [
      { value: 0 as ScoreValue, label: "Incorrect", detail: "Solid black frame, corrupted, blank, or main subject unrecognizable." },
      { value: 1 as ScoreValue, label: "Poor", detail: "Major objects heavily distorted, merged, missing, or inconsistent." },
      { value: 2 as ScoreValue, label: "Mostly correct", detail: "Main subject and scene clearly recognizable with minor quirks." },
      { value: 3 as ScoreValue, label: "Very accurate", detail: "Clean, coherent, faithful depiction of the requested subject/scene." },
    ],
  },
  artifacts: {
    key: "artifacts",
    title: "Artifacts",
    question: "How much visual distortion or unwanted artifacts are present? (0 = best, 3 = worst)",
    guidance: [
      "Look for unintended smearing, muddy textures, ringing, glitches, or warped geometry.",
      "Intentional clean brushstrokes are not artifacts; lower scores mean cleaner images.",
    ],
    options: [
      { value: 0 as ScoreValue, label: "None", detail: "Crisp and natural for its medium; no distracting defects." },
      { value: 1 as ScoreValue, label: "Minor", detail: "Slight noise, faint oversmoothing, or small texture ringing." },
      { value: 2 as ScoreValue, label: "Noticeable", detail: "Obvious muddy/smeared areas, messy swirls, or unnatural warping." },
      { value: 3 as ScoreValue, label: "Severe", detail: "Heavy visual collapse, glitching, unreadable blobs, or solid black frame." },
    ],
  },
} as const;

export const SCORE_COLUMN_KEYS = [
  "a_vg_style_0_3",
  "b_vg_style_0_3",
  "c_vg_style_0_3",
  "d_vg_style_0_3",
  "a_subject_0_3",
  "b_subject_0_3",
  "c_subject_0_3",
  "d_subject_0_3",
  "a_artifacts_0_3",
  "b_artifacts_0_3",
  "c_artifacts_0_3",
  "d_artifacts_0_3",
] as const;

export type ScoreColumnKey = (typeof SCORE_COLUMN_KEYS)[number];
