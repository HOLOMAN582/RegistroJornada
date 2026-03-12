import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import axios from "axios";
import { User, AuthContextType, AuthResult } from "../types";
import api from "../utils/api";

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

// Este tipo refleja lo que devuelve tu backend en POST /auth/login
interface BackendEmployee {
  id: string;
  name: string;
  lastName: string;
  cedula: string;
  email?: string | null;
  phone?: string | null;
  isAdmin: boolean;
  sedeId?: string | null;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem("currentUser");
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
    setIsLoading(false);
  }, []);

  const login = async (cedula: string): Promise<AuthResult> => {
    setIsLoading(true);
    try {
      const { data } = await api.post<BackendEmployee>("/auth/login", {
        cedula,
      });

      const loggedUser: User = {
        id: data.id,
        name: data.name,
        lastName: data.lastName,
        cedula: data.cedula,
        email: data.email ?? "",
        phone: data.phone ?? "",
        isAdmin: data.isAdmin,
        sedeId: data.sedeId ?? undefined,
      };

      setUser(loggedUser);
      localStorage.setItem("currentUser", JSON.stringify(loggedUser));
      return { success: true };
    } catch (error) {
      console.error("Error en login", error);

      if (axios.isAxiosError<{ message?: string }>(error)) {
        if (!error.response) {
          return {
            success: false,
            error:
              "No fue posible conectar con el servidor. Verifica que el backend esté ejecutándose en http://localhost:4000.",
          };
        }

        return {
          success: false,
          error:
            error.response.data?.message ||
            "No se pudo iniciar sesión. Intenta nuevamente.",
        };
      }

      return {
        success: false,
        error: "No se pudo iniciar sesión. Intenta nuevamente.",
      };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = (): void => {
    setUser(null);
    localStorage.removeItem("currentUser");
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};
