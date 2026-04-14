import { create } from "zustand";
import { toast } from "sonner";
import { authService } from "@/services/authService";
import type { AuthState } from "@/types/store";

const STORAGE_KEY = 'auth_token'

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: localStorage.getItem(STORAGE_KEY),
  user: null,
  loading: false,

  setAccessToken: (accessToken) => {
    if (accessToken) {
      localStorage.setItem(STORAGE_KEY, accessToken)
    } else {
      localStorage.removeItem(STORAGE_KEY)
    }
    set({ accessToken });
  },

  clearState: () => {
    localStorage.removeItem(STORAGE_KEY)
    set({ accessToken: null, user: null, loading: false });
  },

  signUp: async (username, password, email, firstName, lastName) => {
    try {
      set({ loading: true });
      await authService.signUp(username, password, email, firstName, lastName);
      toast.success("Đăng ký thành công! Bạn sẽ được chuyển đến trang đăng nhập");
    } catch (error) {
      console.error(error);
      toast.error("Đăng ký thất bại");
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
      toast.success("Chào mừng quay lại!");
    } catch (error) {
      console.error(error);
      toast.error("Đăng nhập thất bại!");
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
      toast.success("Chào mừng!");
    } catch (error) {
      console.error(error);
      toast.error("Đăng nhập Google thất bại!");
    } finally {
      set({ loading: false });
    }
  },

  signOut: async () => {
    try {
      get().clearState();
      await authService.signOut();
      toast.success("Đăng xuất thành công!");
    } catch (error) {
      console.error(error);
      toast.error("Có lỗi khi đăng xuất. Vui lòng thử lại!");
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
      toast.error("Có lỗi khi lấy thông tin người dùng. Vui lòng thử lại!");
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
      toast.success("Nếu email tồn tại, link đặt lại mật khẩu đã được gửi!");
    } catch (error) {
      console.error(error);
      toast.error("Có lỗi xảy ra. Vui lòng thử lại!");
    } finally {
      set({ loading: false });
    }
  },

  resetPassword: async (token, password) => {
    try {
      set({ loading: true });
      await authService.resetPassword(token, password);
      toast.success("Đặt lại mật khẩu thành công! Vui lòng đăng nhập lại.");
      return true;
    } catch (error) {
      console.error(error);
      toast.error("Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn!");
      return false;
    } finally {
      set({ loading: false });
    }
  },
}));
