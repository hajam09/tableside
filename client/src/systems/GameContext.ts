import { GameStore } from './GameStore';
import { SystemManager } from './SystemManager';
import { timeService } from './TimeService';
import type { CameraController } from './camera/CameraController';
import type { GridSystem } from './grid/GridSystem';
import type { RestaurantSystem } from './restaurant/RestaurantSystem';
import type { PlacementController } from './restaurant/PlacementController';
import type { ToastLayer } from '../ui/ToastLayer';
import type { CookingSystem } from './cooking/CookingSystem';

/** Shared scene context; unlike window globals, this remains a typed module boundary. */
export const gameContext = {
  systemManager: null as SystemManager | null,
  store: new GameStore(),
  time: timeService,
  cameraController: null as CameraController | null,
  gridSystem: null as GridSystem | null,
  restaurantSystem: null as RestaurantSystem | null,
  placementController: null as PlacementController | null,
  toastLayer: null as ToastLayer | null,
  cookingSystem: null as CookingSystem | null,
  ui: {
    modalOpen: false,
    modalPointerBlocked: false,
    setModalOpen(modalOpen: boolean): void {
      this.modalOpen = modalOpen;
    },
  },
};
