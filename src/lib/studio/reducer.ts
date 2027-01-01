import type { GeneratedLook, Photo, StudioStep } from "./types";

export type StudioState = {
  step: StudioStep;
  photo: Photo | null;
  result: GeneratedLook | null;
  status: "idle" | "processing" | "done" | "error";
  error: string;
};

export type StudioAction =
  | { type: "photo"; photo: Photo }
  | { type: "navigate"; step: StudioStep }
  | { type: "style" }
  | { type: "start" }
  | { type: "success"; result: GeneratedLook }
  | { type: "failure"; error: string }
  | { type: "cancel" }
  | { type: "reset" };

export const initialStudioState: StudioState = {
  step: 1,
  photo: null,
  result: null,
  status: "idle",
  error: "",
};

export function studioReducer(
  state: StudioState,
  action: StudioAction,
): StudioState {
  switch (action.type) {
    case "photo":
      return { ...initialStudioState, photo: action.photo, step: 2 };
    case "navigate":
      if (
        state.status === "processing" ||
        (action.step === 2 && !state.photo) ||
        (action.step === 3 && !state.result)
      )
        return state;
      return { ...state, step: action.step };
    case "style":
      return { ...state, result: null, status: "idle", error: "" };
    case "start":
      return state.photo
        ? { ...state, step: 3, result: null, status: "processing", error: "" }
        : state;
    case "success":
      return state.status === "processing"
        ? { ...state, result: action.result, status: "done", error: "" }
        : state;
    case "failure":
      return state.status === "processing"
        ? { ...state, status: "error", error: action.error }
        : state;
    case "cancel":
      return {
        ...state,
        step: state.photo ? 2 : 1,
        status: "idle",
        result: null,
        error: "",
      };
    case "reset":
      return initialStudioState;
  }
}
