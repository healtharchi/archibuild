import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { useBuildingStore } from './app/store/buildingStore.ts'
import { addRoomCommand } from './app/commands/roomCommands.ts'
import type { Vec2 } from './domain/model/types.ts'

// Dev helper exposed on window
if (import.meta.env.DEV) {
  (window as any).__archiBuild = {
    addRoom(storyId: string, outline: Vec2[], name: string) {
      useBuildingStore.getState().dispatch(addRoomCommand(storyId, outline, name));
    },
    getStore() { return useBuildingStore.getState(); },
  };
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
