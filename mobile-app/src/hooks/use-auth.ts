import * as SecureStore from "expo-secure-store";

const getToken = async (): Promise<string | null> => {
    const token = await SecureStore.getItemAsync("token");
    return token;
};

const storeToken = async (token: string): Promise<void> => {
    await SecureStore.setItemAsync("token", token);
};

const clearToken = async (): Promise<void> => {
    await SecureStore.deleteItemAsync("token");
};

const isAuthenticated = async (): Promise<boolean> => {
    const token = await SecureStore.getItemAsync("token");
    const authenticated = !!token;
    return authenticated;
};

export const useAuth = {
    getToken,
    storeToken,
    clearToken,
    isAuthenticated,
};