const standard = Object.freeze({
  appName: "Deck of Gains",
  setupSubtitle: "Customize your workout before the first draw.",
  standardTerminology: "Standard",
  f3Label: "F3",
  f3Terminology: "F3 Terminology",
  groupJoin: "Create or join a group",
  roomPlaceholder: "Enter a room name",
  join: "Join",
  activeRoom: "Active room",
  changeRoom: "Change room",
  exerciseMultipliers: "Exercise Multipliers",
  "suit.hearts": "Hearts",
  "suit.spades": "Spades",
  "suit.diamonds": "Diamonds",
  "suit.clubs": "Clubs",
  "exercise.hearts": "Jumping Jacks",
  "exercise.spades": "Squats",
  "exercise.diamonds": "Pushups",
  "exercise.clubs": "Abs",
  theme: "Theme",
  "theme.casino": "Casino",
  "theme.rugged": "Rugged",
  "theme.plain": "Plain",
  mode: "Mode",
  endlessMode: "Endless Mode",
  endlessDescription: "Keep cycling through the deck without stopping.",
  autoDraw: "Enable Auto-Draw",
  autoDrawDescription: "Automatically draw the next hand after the timer expires.",
  autoDrawInterval: "Auto-Draw Interval",
  autoDrawDefault: "Default is 2 minutes 30 seconds.",
  minutes: "Minutes",
  seconds: "Seconds",
  startWorkout: "Start Workout",
  drawCards: "Draw Cards",
  newSet: "New Set",
  round: "Round {round}",
  roundFinite: "Round {round} of {total}",
  drawCountdown: "{label} ({minutes}:{seconds})",
  sprintInstruction: "Complete 2 sprints of 50 yards each.",
  feedbackHeading: "What do you think of Deck of Gains?",
  thumbsUp: "👍 Thumbs up",
  thumbsDown: "👎 Thumbs down",
  feedbackSkip: "Skip, and start a new workout",
  feedbackFollowUp: "Is there any specific feedback you'd like to send?",
  feedbackLabel: "Your feedback",
  feedbackSubmit: "Send feedback",
  cancel: "Cancel",
  footerCredit: "Made with tough love by",
  contactEmail: "forge@ptx.sh",
  sourceCode: "Source Code",
  scripture: "Prov 27:17",
});

const f3 = Object.freeze({
  contactEmail: "firewall@ptx.sh",
  setupSubtitle: "Customize your beatdown before the first draw.",
  groupJoin: "Create or join a PAX",
  "exercise.hearts": "Side Straddle Hops",
  "exercise.diamonds": "Merkins",
  "exercise.clubs": "Big Boy Sit-ups",
  startWorkout: "Start Beatdown",
  newSet: "New Beatdown",
  feedbackSkip: "Skip, and start a new beatdown",
});

export function normalizeTerminology(value) {
  return value === "f3" ? "f3" : "standard";
}

export function text(key, terminology = "standard", values = {}) {
  const template = (terminology === "f3" ? f3[key] : undefined) ?? standard[key];
  if (template === undefined) {
    throw new Error(`Unknown wording key: ${key}`);
  }
  return template.replace(/\{(\w+)\}/g, (token, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : token,
  );
}

export function applyTerminology(terminology, root = document) {
  root.querySelectorAll("[data-wording]").forEach((element) => {
    element.textContent = text(element.dataset.wording, terminology);
  });
  root.querySelectorAll("[data-wording-email]").forEach((element) => {
    const email = text(element.dataset.wordingEmail, terminology);
    element.textContent = email;
    element.setAttribute("href", `mailto:${email}`);
  });
  root.querySelectorAll("[data-wording-aria-label]").forEach((element) => {
    element.setAttribute("aria-label", text(element.dataset.wordingAriaLabel, terminology));
  });
  root.querySelectorAll("[data-wording-placeholder]").forEach((element) => {
    element.setAttribute(
      "placeholder",
      text(element.dataset.wordingPlaceholder, terminology),
    );
  });
}
