import { configureStore } from "@reduxjs/toolkit";
import authReducer, { sessionEnded } from "@/features/auth/authSlice";
import { apiClient } from "@/services/apiClient";

export const store = configureStore({ reducer: { auth: authReducer } });

// If the session cannot be renewed, the screen must show "signed out".
apiClient.setSessionEndHandler(() => store.dispatch(sessionEnded()));
