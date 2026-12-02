import assert from "node:assert/strict";
import { test } from "node:test";
import { relightPrompt } from "./prompts";
import type { SceneDirection } from "@/lib/types";

const direction = (staging?: SceneDirection["staging"]): SceneDirection => ({
  id: "set", label: "Set", surface: "a warm plaster wall", props: "a small vase at the edge", light: "soft window light", ...(staging ? { staging } : {}),
});

test("a standing set keeps the product standing with a contact shadow at its base", () => {
  const prompt = relightPrompt(direction());
  assert.match(prompt, /the product stands on a warm plaster wall/);
  assert.match(prompt, /contact shadow at its base/);
});

test("a hanging set hangs the garment on a hanger in front of the surface", () => {
  const prompt = relightPrompt(direction("hanging"));
  assert.match(prompt, /hangs on a simple hanger in front of a warm plaster wall/);
  assert.doesNotMatch(prompt, /stands on/);
});

test("a flat set lays the garment flat, seen from directly above", () => {
  const prompt = relightPrompt(direction("flat"));
  assert.match(prompt, /lies flat on a warm plaster wall, seen from directly above/);
  assert.doesNotMatch(prompt, /stands on|contact shadow at its base/);
});

test("every staging keeps the product and its print unchanged and never asks for people", () => {
  for (const staging of [undefined, "hanging", "flat"] as const) {
    const prompt = relightPrompt(direction(staging));
    assert.match(prompt, /Keep the product exactly as it is/);
    assert.match(prompt, /no people/);
  }
});
