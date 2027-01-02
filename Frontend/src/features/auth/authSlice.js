import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import * as authApi from "@/services/authApi";
import { errorMessage } from "@/services/apiClient";

export const AUTH_STATUS = Object.freeze({
  CHECKING: "checking",
  SIGNED_IN: "signedIn",
  SIGNED_OUT: "signedOut",
});

const toThunk = (type, task) =>
  createAsyncThunk(type, async (input, { rejectWithValue }) => {
    try {
      return await task(input);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  });

export const restoreSession = toThunk("auth/restore", authApi.restoreSession);
export const login = toThunk("auth/login", authApi.login);
export const logout = toThunk("auth/logout", authApi.logout);

const signedIn = (state, { payload }) => {
  state.status = AUTH_STATUS.SIGNED_IN;
  state.user = payload;
};

const signedOut = (state) => {
  state.status = AUTH_STATUS.SIGNED_OUT;
  state.user = null;
};

const authSlice = createSlice({
  name: "auth",
  initialState: { status: AUTH_STATUS.CHECKING, user: null },
  reducers: { sessionEnded: signedOut },
  extraReducers: (builder) => {
    builder
      .addCase(restoreSession.fulfilled, signedIn)
      .addCase(restoreSession.rejected, signedOut)
      .addCase(login.fulfilled, signedIn)
      .addCase(logout.fulfilled, signedOut);
  },
});

export const { sessionEnded } = authSlice.actions;
export default authSlice.reducer;
