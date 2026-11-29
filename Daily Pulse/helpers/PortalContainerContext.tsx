import { createContext } from "react";

/**
 * Where overlays such as the Explain sheet render. null = document.body (the app itself).
 * The dev-only App Store screenshot frames set it so the sheet opens inside the phone mock-up.
 */
export const PortalContainerContext = createContext<HTMLElement | null>(null);
