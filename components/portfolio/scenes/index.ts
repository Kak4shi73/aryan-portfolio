import type { Tool } from "../../../content/tools";
import { agentScenes } from "./agents";
import { backendScenes } from "./backend";
import { deliveryScenes } from "./delivery";
import { interfaceScenes } from "./interface";
import type { Scene } from "./kit";
import { motionScenes } from "./motion";

/** What each key puts on the screen. The type makes sure none is missed. */
export const scenes: Record<Tool, Scene> = {
  ...interfaceScenes,
  ...backendScenes,
  ...motionScenes,
  ...deliveryScenes,
  ...agentScenes,
};
export { familyScene } from "./family";
export { Player } from "./player";
