"use client";
import { WorkspaceProvider } from "../lib/workspace";
export default function Providers({ children }) { return <WorkspaceProvider>{children}</WorkspaceProvider>; }
