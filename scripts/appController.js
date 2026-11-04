import { readUrlState, buildStateUrl, migrateLegacyUrlState } from "./urlState.js";
import { text } from "./terminology.js";
import {
  suits,
  defaultMultipliers,
  totalRounds,
  defaultAutoDrawIntervalSeconds,
} from "./constants.js";
import { applyTheme, deriveInitialTheme } from "./theme.js";
import { buildDeck, calculateTotals, createCardElement } from "./deck.js";
import {
  bindStateToWindow,
  getState,
  replaceState,
  setDeck,
  setLastDrawn,
  setRoundCompleted,
  setRoundNumber,
  setStarted,
  subscribe,
  suppressNotifications,
  updateConfiguration,
} from "./workoutState.js";
import {
  deserializeState,
  persistState,
  replaceStateWithAutoDrawRemaining,
  serializeState,
  resolveRoomCode,
  subscribeToPopState,
} from "./persistence.js";
import {
  loadStoredConfiguration,
  storeConfiguration,
} from "./configStorage.js";
import {
  normalizeConfiguration,
  serializeConfiguration,
} from "./configuration.js";
import { createAutoDrawController } from "./autoDrawController.js";
import { createRoomSyncController } from "./roomSyncController.js";
import {
  populateConfigurationForm as renderConfigurationForm,
  readAutoDrawIntervalFromInputs,
  renderWorkoutFromState as renderWorkoutView,
  showConfigurationScreen,
  updateAutoDrawIntervalVisibility,
  updateRoundTitle as renderRoundTitle,
} from "./workoutView.js";
import { playDrawSound, playSwitchClick } from "./audio.js";
import { checkSyncHealth, createRoomSync } from "./syncClient.js";
import {
  createFeedbackPrompt,
  hasSubmittedFeedback,
  rememberFeedbackSubmission,
} from "./feedbackPrompt.js";

import Analytics from "./analytics.js";

const AUTO_DRAW_REMAINING_UPDATE_MS = 1000;

function getAnalyticsMode(configuration) {
  return configuration.endless ? "endless" : "finite";
}

let configurationListenersInitialized = false;
let lastStoredConfiguration = null;

const autoDrawController = createAutoDrawController({
  getState,
  onAutoDraw: () => {
    drawCards({ trigger: "auto" });
  },
  persistRemainingSeconds: (remainingSeconds) => {
    replaceStateWithAutoDrawRemaining(getState(), remainingSeconds);
  },
  defaultIntervalSeconds: defaultAutoDrawIntervalSeconds,
  autoDrawRemainingUpdateMs: AUTO_DRAW_REMAINING_UPDATE_MS,
});

const roomSyncController = createRoomSyncController({
  resolveRoomCode,
  createRoomSync,
});

function hasConfigurationParams(params) {
  if (!(params instanceof URLSearchParams)) {
    return false;
  }

  return [
    "terminology",
    "theme",
    "rugged",
    "endless",
    "multipliers",
    "auto",
    "autoIntervalSeconds",
    "autoInterval",
    "autoRemainingSeconds",
  ].some((param) => params.has(param));
}

function resolveRoomCodeFromLocation() {
  return roomSyncController.resolveRoomCodeFromLocation();
}

function requestRoomJoin() {
  if (!roomSyncController.isEnabled()) {
    return;
  }
  const roomCode = roomSyncController.getRoomInputValue();
  void Analytics.roomJoinRequested();
  roomSyncController.updateRoomParam(roomCode);
  void syncToRoom(roomCode);
}

async function syncToRoom(roomCode) {
  const remoteState = await roomSyncController.syncToRoom(
    roomCode,
    applyRemoteState,
  );
  if (remoteState) {
    applyRemoteState(remoteState);
  }
  return remoteState;
}

function persistConfigurationIfChanged(configuration) {
  const serialized = serializeConfiguration(configuration);
  if (serialized === lastStoredConfiguration) {
    return;
  }

  storeConfiguration(configuration);
  lastStoredConfiguration = serialized;
}

function applyRemoteState(remoteState) {
  if (!remoteState || typeof remoteState !== "object") {
    return;
  }

  const previousState = getState();
  roomSyncController.markRemoteStateReceived();
  roomSyncController.suppressOutbound(() => {
    replaceState(remoteState);
    const state = getState();
    roomSyncController.rememberSyncedState(state);
    applyTheme(state.configuration?.theme);
    populateConfigurationForm(state);
    ensureConfigurationListeners();
    persistConfigurationIfChanged(state.configuration);
    if (state.started) {
      renderWorkoutFromState(state);
    } else {
      showConfigurationScreen();
    }
    void Analytics.trackView(state.started ? "workout" : "setup");
    if (state.started && !previousState.started) {
      void Analytics.workoutResumed({
        source: "room",
        round: state.roundNumber,
        theme: state.configuration.theme,
        mode: getAnalyticsMode(state.configuration),
        has_room: true,
      });
    }
  });
}

function sendStateToSync(state) {
  roomSyncController.sendState(state);
}

function resolveConfigurationFromSources({
  params,
  sourceConfiguration,
  derivedTheme,
}) {
  const storedConfiguration = loadStoredConfiguration();
  const useStored = storedConfiguration && !hasConfigurationParams(params);
  const baseConfiguration = useStored
    ? storedConfiguration
    : sourceConfiguration;

  return {
    configuration: normalizeConfiguration({
      ...baseConfiguration,
      theme: baseConfiguration?.theme ?? derivedTheme,
    }),
  };
}

function populateConfigurationForm(state) {
  renderConfigurationForm({
    state,
    defaultAutoDrawIntervalSeconds,
    defaultMultipliers,
    roomCode: resolveRoomCodeFromLocation(),
    suits,
  });
}

function ensureConfigurationListeners() {
  if (configurationListenersInitialized) {
    return;
  }

  const joinRoomButton = document.getElementById("join-room");
  if (joinRoomButton) {
    joinRoomButton.addEventListener("click", () => {
      requestRoomJoin();
    });
  }

  const changeRoomButton = document.getElementById("change-room");
  if (changeRoomButton) {
    changeRoomButton.addEventListener("click", () => {
      if (!roomSyncController.isEnabled()) {
        return;
      }
      const roomInput = document.getElementById("room-code");
      const currentRoom = resolveRoomCodeFromLocation();
      if (roomInput) {
        roomInput.value = currentRoom ?? "";
      }
      roomSyncController.updateRoomParam(null);
      roomSyncController.stopSession();
      if (roomInput) {
        roomInput.focus();
        roomInput.select();
      }
    });
  }

  const roomInput = document.getElementById("room-code");
  if (roomInput) {
    roomInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        requestRoomJoin();
      }
    });
  }

  suits.forEach((suit) => {
    const select = document.getElementById(`multiplier-${suit}`);
    if (select) {
      select.addEventListener("change", (event) => {
        const value = Number.parseInt(event.target.value, 10);
        updateConfiguration({
          multipliers: {
            [suit]: Number.isFinite(value) ? value : defaultMultipliers[suit],
          },
        });
      });
    }
  });

  const terminologyToggle = document.getElementById("f3-terminology");
  if (terminologyToggle) {
    terminologyToggle.addEventListener("change", (event) => {
      playSwitchClick();
      updateConfiguration({
        terminology: event.target.checked ? "f3" : "standard",
      });
      populateConfigurationForm(getState());
    });
  }

  const themeInputs = document.querySelectorAll('input[name="theme"]');
  themeInputs.forEach((input) => {
    input.addEventListener("change", (event) => {
      const selected = event.target.value;
      const theme = applyTheme(selected);
      updateConfiguration({ theme });
    });
  });

  const endlessToggle = document.getElementById("endless-mode");
  if (endlessToggle) {
    endlessToggle.addEventListener("change", (event) => {
      updateConfiguration({ endless: event.target.checked });
    });
  }

  const autoDrawToggle = document.getElementById("auto-draw-enabled");
  if (autoDrawToggle) {
    autoDrawToggle.addEventListener("change", (event) => {
      const intervalSeconds = readAutoDrawIntervalFromInputs();
      updateConfiguration({
        autoDraw: {
          enabled: event.target.checked,
          intervalSeconds: intervalSeconds ?? defaultAutoDrawIntervalSeconds,
        },
      });
      updateAutoDrawIntervalVisibility(event.target.checked);
      populateConfigurationForm(getState());
    });
  }

  const minutesInput = document.getElementById("auto-draw-minutes");
  const secondsInput = document.getElementById("auto-draw-seconds");
  const handleIntervalChange = () => {
    const intervalSeconds = readAutoDrawIntervalFromInputs();
    updateConfiguration({
      autoDraw: {
        intervalSeconds: intervalSeconds ?? defaultAutoDrawIntervalSeconds,
      },
    });
    populateConfigurationForm(getState());
  };

  if (minutesInput && secondsInput) {
    [minutesInput, secondsInput].forEach((input) => {
      input.addEventListener("change", handleIntervalChange);
      input.addEventListener("blur", () => {
        const intervalSeconds = readAutoDrawIntervalFromInputs();
        if (!intervalSeconds) {
          populateConfigurationForm(getState());
        }
      });
    });
  }

  configurationListenersInitialized = true;
  if (typeof window !== "undefined") {
    window.__configListenersReady = true;
  }
}

function appendNewSetButton(instructionsDiv) {
  const newSetButton = document.createElement("button");
  newSetButton.textContent = text("newSet", getState().configuration.terminology);
  newSetButton.addEventListener("click", async () => {
    const state = getState();
    const roomCode = resolveRoomCodeFromLocation();
    void Analytics.newSetStarted({
      has_room: Boolean(roomCode),
      theme: state.configuration.theme,
      auto_draw: state.configuration.autoDraw.enabled,
    });
    const nextState = {
      configuration: state.configuration,
      deck: buildDeck(),
      roundNumber: 1,
      roundCompleted: false,
      started: false,
      lastDrawn: [],
    };

    if (roomCode) {
      roomSyncController.sendState(nextState);
    }

    const params = serializeState(
      {
        configuration: state.configuration,
        started: false,
      },
      { roomCode },
    );
    history.pushState(null, "", buildStateUrl(params));
    window.location.reload();
  });
  instructionsDiv.appendChild(newSetButton);
}

export function updateRoundTitle() {
  renderRoundTitle({
    state: getState(),
    totalRounds,
  });
}

function renderWorkoutFromState(state) {
  renderWorkoutView({
    appendNewSetButton,
    calculateTotals,
    createFeedbackPrompt: ({ onDismiss }) =>
      createFeedbackPrompt({
        terminology: state.configuration.terminology,
        onDismiss,
        onRating: (data) => {
          rememberFeedbackSubmission();
          void Analytics.feedbackRated(data);
        },
        onSubmit: (data) => {
          rememberFeedbackSubmission();
          void Analytics.feedbackSubmitted(data);
        },
        onSkip: () => {
          rememberFeedbackSubmission();
        },
      }),
    createCardElement,
    hasActiveCountdown: () => autoDrawController.hasActiveCountdown(),
    refreshDrawButtonLabel: () => autoDrawController.refreshDrawButtonLabel(),
    state,
    shouldShowFeedback: () => !hasSubmittedFeedback(),
    totalRounds,
  });
}

function serializeAndRenderState() {
  const state = getState();
  renderWorkoutFromState(state);
}

export function initializeDeck() {
  const newDeck = buildDeck();
  setDeck(newDeck);
  return newDeck;
}

export function doDrawCards() {
  let { deck } = getState();
  if (deck.length === 0) {
    deck = buildDeck();
    setDeck(deck);
  }

  const state = getState();
  const activeDeck = [...state.deck];
  const configuration = state.configuration;
  const cardCount = configuration.endless
    ? Math.min(4, activeDeck.length)
    : activeDeck.length <= 8
      ? activeDeck.length
      : 4;

  const drawnCards = [];
  for (let i = 0; i < cardCount; i += 1) {
    if (activeDeck.length === 0) {
      break;
    }
    const index = Math.floor(Math.random() * activeDeck.length);
    const [card] = activeDeck.splice(index, 1);
    if (card) {
      drawnCards.push(card);
    }
  }

  setDeck(activeDeck);
  setLastDrawn(drawnCards);

  return drawnCards;
}

export function drawCards({ trigger = "manual" } = {}) {
  updateRoundTitle();

  let drawnCards = [];
  let stateBeforeDraw;
  suppressNotifications(() => {
    stateBeforeDraw = getState();
    drawnCards = doDrawCards();
    const newRoundNumber = stateBeforeDraw.roundNumber + 1;
    setRoundCompleted(true);
    setRoundNumber(newRoundNumber);
    playDrawSound({ count: drawnCards.length });
  });

  const stateAfterDraw = getState();
  const totals = calculateTotals(drawnCards, stateBeforeDraw.configuration);
  const repTotal = Object.values(totals).reduce((sum, value) => sum + value, 0);
  const finalDraw =
    !stateBeforeDraw.configuration.endless && stateAfterDraw.deck.length === 0;

  void Analytics.roundDrawn({
    round: stateBeforeDraw.roundNumber,
    trigger,
    card_count: drawnCards.length,
    rep_total: repTotal,
    remaining_cards: stateAfterDraw.deck.length,
    final_draw: finalDraw,
  });
  if (finalDraw) {
    void Analytics.workoutCompleted({
      round_count: stateBeforeDraw.roundNumber,
      trigger,
      theme: stateBeforeDraw.configuration.theme,
      auto_draw: stateBeforeDraw.configuration.autoDraw.enabled,
      has_room: Boolean(resolveRoomCodeFromLocation()),
    });
  }

  serializeAndRenderState();
  autoDrawController.schedule(getState());
}

export async function startWorkout() {
  const roomCode = roomSyncController.getRoomInputValue();

  if (roomSyncController.isEnabled()) {
    roomSyncController.updateRoomParam(roomCode);
    const remoteState = await syncToRoom(roomCode);
    if (remoteState) {
      return;
    }
  }
  const stateSnapshot = getState();
  const multipliers = { ...defaultMultipliers };
  suits.forEach((suit) => {
    const select = document.getElementById(`multiplier-${suit}`);
    if (select) {
      const value = Number.parseInt(select.value, 10);
      multipliers[suit] = Number.isFinite(value)
        ? value
        : defaultMultipliers[suit];
    }
  });

  const selectedThemeInput = document.querySelector(
    'input[name="theme"]:checked',
  );
  const themeCandidate = selectedThemeInput
    ? selectedThemeInput.value
    : stateSnapshot.configuration.theme;
  const theme = applyTheme(themeCandidate);

  const endlessToggle = document.getElementById("endless-mode");
  const endless = endlessToggle
    ? endlessToggle.checked
    : stateSnapshot.configuration.endless;
  const autoDrawToggle = document.getElementById("auto-draw-enabled");
  const autoDrawMinutesInput = document.getElementById("auto-draw-minutes");
  const autoDrawSecondsInput = document.getElementById("auto-draw-seconds");

  const minutesValue = autoDrawMinutesInput
    ? Number.parseInt(autoDrawMinutesInput.value, 10)
    : NaN;
  const secondsValue = autoDrawSecondsInput
    ? Number.parseInt(autoDrawSecondsInput.value, 10)
    : NaN;
  const normalizedMinutes =
    Number.isFinite(minutesValue) && minutesValue >= 0 ? minutesValue : 0;
  const normalizedSeconds =
    Number.isFinite(secondsValue) && secondsValue >= 0
      ? Math.min(secondsValue, 59)
      : 0;
  const computedIntervalSeconds = normalizedMinutes * 60 + normalizedSeconds;
  const fallbackIntervalSeconds =
    stateSnapshot.configuration.autoDraw.intervalSeconds ??
    defaultAutoDrawIntervalSeconds;
  const intervalSeconds =
    computedIntervalSeconds > 0
      ? computedIntervalSeconds
      : fallbackIntervalSeconds;

  autoDrawController.clear();

  const autoDrawEnabled = autoDrawToggle
    ? autoDrawToggle.checked
    : stateSnapshot.configuration.autoDraw.enabled;

  suppressNotifications(() => {
    const terminologyToggle = document.getElementById("f3-terminology");
    const terminology = terminologyToggle
      ? terminologyToggle.checked
        ? "f3"
        : "standard"
      : stateSnapshot.configuration.terminology;
    updateConfiguration({ multipliers, theme, endless, terminology });
    setDeck(buildDeck());
    setRoundNumber(1);
    setRoundCompleted(false);
    setLastDrawn([]);
    setStarted(true);
    updateConfiguration({
      autoDraw: {
        enabled: autoDrawEnabled,
        intervalSeconds,
      },
    });
  });

  void Analytics.trackView("workout");
  void Analytics.workoutStarted({
    theme,
    mode: endless ? "endless" : "finite",
    auto_draw: autoDrawEnabled,
    auto_interval_seconds: intervalSeconds,
    has_room: Boolean(roomCode),
    hearts_multiplier: multipliers.hearts,
    spades_multiplier: multipliers.spades,
    diamonds_multiplier: multipliers.diamonds,
    clubs_multiplier: multipliers.clubs,
  });

  populateConfigurationForm(getState());
  renderWorkoutFromState(getState());
  autoDrawController.schedule(getState());
}

function handleRestoredState(restored) {
  const previousState = getState();
  const params = readUrlState();
  const derivedTheme = deriveInitialTheme(params);
  const { configuration } = resolveConfigurationFromSources({
    params,
    sourceConfiguration: restored.configuration,
    derivedTheme,
  });

  replaceState(
    {
      ...restored,
      configuration,
    },
    { silent: true },
  );

  applyTheme(configuration.theme);
  populateConfigurationForm(getState());
  ensureConfigurationListeners();
  persistConfigurationIfChanged(getState().configuration);

  if (getState().started) {
    renderWorkoutFromState(getState());
    autoDrawController.ensure(getState());
  } else {
    showConfigurationScreen();
  }

  const restoredState = getState();
  void Analytics.trackView(restoredState.started ? "workout" : "setup");
  if (restoredState.started && !previousState.started) {
    void Analytics.workoutResumed({
      source: "url",
      round: restoredState.roundNumber,
      theme: restoredState.configuration.theme,
      mode: getAnalyticsMode(restoredState.configuration),
      has_room: Boolean(resolveRoomCodeFromLocation()),
    });
  }
}

export async function initializeApp() {
  migrateLegacyUrlState();
  Analytics.initialize();
  bindStateToWindow(window);

  const params = readUrlState();
  const roomCode = resolveRoomCode(params);
  const persisted = deserializeState(params);
  const derivedTheme = deriveInitialTheme(params);
  const { configuration } = resolveConfigurationFromSources({
    params,
    sourceConfiguration: persisted.configuration,
    derivedTheme,
  });
  let initialState = {
    ...persisted,
    configuration,
  };

  // Theme the first render before waiting on optional group-sync networking.
  applyTheme(configuration.theme);

  const syncEnabled = await checkSyncHealth();
  roomSyncController.setEnabled(syncEnabled);
  roomSyncController.setControlsEnabled(syncEnabled);

  let remoteState = null;
  if (roomCode && syncEnabled) {
    const syncResult = await roomSyncController.ensureSession(
      roomCode,
      applyRemoteState,
    );
    remoteState = syncResult.remoteState;
    if (remoteState) {
      initialState = remoteState;
    }
  }

  replaceState(initialState, { silent: true });

  const stateSnapshot = getState();
  applyTheme(stateSnapshot.configuration.theme);
  populateConfigurationForm(stateSnapshot);
  ensureConfigurationListeners();
  persistConfigurationIfChanged(stateSnapshot.configuration);

  roomSyncController.updateRoomControls(roomCode);

  if (stateSnapshot.started) {
    renderWorkoutFromState(stateSnapshot);
  } else {
    showConfigurationScreen();
  }

  void Analytics.trackView(stateSnapshot.started ? "workout" : "setup");
  if (stateSnapshot.started) {
    void Analytics.workoutResumed({
      source: remoteState ? "room" : "url",
      round: stateSnapshot.roundNumber,
      theme: stateSnapshot.configuration.theme,
      mode: getAnalyticsMode(stateSnapshot.configuration),
      has_room: Boolean(roomCode),
    });
  }

  const remainingSeconds = remoteState
    ? null
    : persisted.autoDrawRemainingSeconds;
  autoDrawController.ensure(stateSnapshot, { remainingSeconds });
  if (roomCode && syncEnabled) {
    roomSyncController.rememberSyncedState(stateSnapshot);
  }

  subscribe((state) => {
    persistState(state);
    autoDrawController.ensure(state);
    persistConfigurationIfChanged(state.configuration);
    sendStateToSync(state);
  });

  subscribeToPopState((restored) => {
    const nextParams = readUrlState();
    const nextRoomCode = resolveRoomCode(nextParams);
    roomSyncController
      .ensureSession(nextRoomCode, applyRemoteState)
      .then(({ remoteState: nextRemoteState }) => {
        if (nextRoomCode) {
          if (nextRemoteState) {
            applyRemoteState(nextRemoteState);
            return;
          }
          if (roomSyncController.hasRemoteState()) {
            return;
          }
        }
        handleRestoredState(restored);
        autoDrawController.ensure(getState(), {
          remainingSeconds: restored.autoDrawRemainingSeconds,
        });
      });
  });
}
