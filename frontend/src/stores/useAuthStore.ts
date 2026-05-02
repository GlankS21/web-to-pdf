import { create } from "zustand";
import { toast } from "sonner";
import { authService } from "@/services/authService";
import type { AuthState } from "@/types/store";

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  user: null,
  loading: false,

  setAccessToken: (accessToken) => {set({ accessToken });},

  clearState: () => {set({ accessToken: null, user: null, loading: false });},

  signUp: async (username, password, email, firstName, lastName) => {
    try {
      set({ loading: true });
      await authService.signUp(username, password, email, firstName, lastName);
      toast.success("Регистрация прошла успешно! Вы будете перенаправлены на страницу входа");
    } catch (error) {
      console.error(error);
      toast.error("Ошибка регистрации");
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
      toast.success("С возвращением!");
    } catch (error) {
      console.error(error);
      toast.error("Ошибка входа!");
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
      toast.success("Добро пожаловать!");
    } catch (error) {
      console.error(error);
      toast.error("Ошибка входа через Google!");
    } finally {
      set({ loading: false });
    }
  },

  signOut: async () => {
    try {
      get().clearState();
      await authService.signOut();
      toast.success("Вы успешно вышли из аккаунта!");
    } catch (error) {
      console.error(error);
      toast.error("Произошла ошибка при выходе. Пожалуйста, попробуйте снова!");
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
      toast.success("Ссылка для сброса пароля отправлена!");
    } catch (error) {
      console.error(error);
      toast.error("Произошла ошибка. Пожалуйста, попробуйте снова!");
    } finally {
      set({ loading: false });
    }
  },

  resetPassword: async (token, password) => {
    try {
      set({ loading: true });
      await authService.resetPassword(token, password);
      toast.success("Пароль успешно сброшен! Пожалуйста, войдите снова.");
      return true;
    } catch (error) {
      console.error(error);
      toast.error("Ссылка для сброса пароля недействительна или срок ее действия истек!");
      return false;
    } finally {
      set({ loading: false });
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
      toast.error("Произошла ошибка при получении данных пользователя. Пожалуйста, попробуйте снова!");
    } finally {
      set({ loading: false });
    }
  },
}));
