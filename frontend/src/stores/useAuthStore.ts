import { create } from "zustand";
import { toast } from "sonner";
import { authService } from "@/services/authService";
import type { AuthState } from "@/types/store";

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  user: null,
  loading: false,

  setAccessToken: (accessToken) => {
    set({ accessToken });
  },

  clearState: () => {
    set({ accessToken: null, user: null, loading: false });
  },

  signUp: async (username, password, email, firstName, lastName) => {
    try {
      set({ loading: true });
      await authService.signUp(username, password, email, firstName, lastName);
      toast.success("Registered successfully! You will be redirected to the login page");
    } catch (error) {
      console.error(error);
      toast.error("Registration failed");
    } finally {
      set({ loading: false });
    }
  },

  signIn: async (username, password) => {
    try {
      set({ loading: true });
      const { accessToken } = await authService.signIn(username, password);
      get().setAccessToken(accessToken);
      await get().fetchMe();
      toast.success("Welcome back!");
    } catch (error) {
      console.error(error);
      toast.error("Login failed!");
    } finally {
      set({ loading: false });
    }
  },

  googleSignIn: async (credential) => {
    try {
      set({ loading: true });
      const { accessToken } = await authService.googleSignIn(credential);
      get().setAccessToken(accessToken);
      await get().fetchMe();
      toast.success("Welcome!");
    } catch (error) {
      console.error(error);
      toast.error("Google login failed!");
    } finally {
      set({ loading: false });
    }
  },

  signOut: async () => {
    try {
      get().clearState();
      await authService.signOut();
      toast.success("Sign out successfully!");
    } catch (error) {
      console.error(error);
      toast.error("There was an error logging out. Please try again!");
    }
  },

  fetchMe: async () => {
    try {
      set({ loading: true });
      const user = await authService.fetchMe();
      set({ user });
    } catch (error) {
      console.error(error);
      set({ user: null, accessToken: null });
      toast.error("There was an error retrieving user information. Please try again!");
    } finally {
      set({ loading: false });
    }
  },

  refresh: async () => {
    try {
      set({ loading: true });
      const { user, fetchMe, setAccessToken } = get();
      const accessToken = await authService.refresh();
      setAccessToken(accessToken);
      if (!user) {
        await fetchMe();
      }
    } catch (error) {
      console.error(error);
      get().clearState();
    } finally {
      set({ loading: false });
    }
  },

  forgotPassword: async (email) => {
    try {
      set({ loading: true });
      await authService.forgotPassword(email);
      toast.success("The password reset link has been sent!");
    } catch (error) {
      console.error(error);
      toast.error("An error occurred. Please try again!");
    } finally {
      set({ loading: false });
    }
  },

  resetPassword: async (token, password) => {
    try {
      set({ loading: true });
      await authService.resetPassword(token, password);
      toast.success("Password reset successful! Please log in again.");
      return true;
    } catch (error) {
      console.error(error);
      toast.error("The password reset link is invalid or has expired!");
      return false;
    } finally {
      set({ loading: false });
    }
  },
}));
