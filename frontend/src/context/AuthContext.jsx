import React, {
  createContext,
  useContext,
  useState,
  useEffect
} from 'react';
import axios from 'axios';

const AuthContext = createContext(null);

const USER_STORAGE_KEY = 'agromarket_user';
const TOKEN_STORAGE_KEY = 'agromarket_token';

const getStoredUser = () => {
  try {
    const savedUser = localStorage.getItem(USER_STORAGE_KEY);

    if (!savedUser) return null;

    const parsedUser = JSON.parse(savedUser);

    if (
      !parsedUser ||
      typeof parsedUser !== 'object' ||
      Array.isArray(parsedUser)
    ) {
      return null;
    }

    return parsedUser;
  } catch {
    return null;
  }
};

const getStoredToken = () => {
  try {
    const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);

    return typeof savedToken === 'string' && savedToken.trim()
      ? savedToken
      : null;
  } catch {
    return null;
  }
};

const saveAuthData = (jwtToken, userData) => {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, jwtToken);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
  } catch {
    // Authentication can continue for this session
    // even if browser storage is unavailable.
  }
};

const clearStoredAuthData = () => {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup errors.
  }
};

const getErrorMessage = (error, fallback) => {
  const serverMessage = error?.response?.data?.message;

  if (typeof serverMessage === 'string' && serverMessage.trim()) {
    return serverMessage;
  }

  if (error?.response) {
    return fallback;
  }

  return 'Unable to connect to the server. Please try again.';
};

const isValidAuthResponse = (data) => {
  return (
    data &&
    typeof data.token === 'string' &&
    data.token.trim().length > 0 &&
    data.user &&
    typeof data.user === 'object' &&
    !Array.isArray(data.user)
  );
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(getStoredUser);
  const [token, setToken] = useState(getStoredToken);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common.Authorization = `Bearer ${token}`;
    } else {
      delete axios.defaults.headers.common.Authorization;
    }
  }, [token]);

  const saveAuthenticatedUser = (jwtToken, userData) => {
    saveAuthData(jwtToken, userData);

    axios.defaults.headers.common.Authorization = `Bearer ${jwtToken}`;

    setToken(jwtToken);
    setUser(userData);
  };

  const loginUser = async (identifier, password) => {
    const cleanIdentifier =
      typeof identifier === 'string' ? identifier.trim() : '';

    if (!cleanIdentifier || !password) {
      return {
        success: false,
        message: 'Phone/email and password are required.'
      };
    }

    setLoading(true);

    try {
      const res = await axios.post('/api/auth/login', {
        identifier: cleanIdentifier,
        password
      });

      if (!isValidAuthResponse(res.data)) {
        return {
          success: false,
          message: 'Invalid login response from server.'
        };
      }

      const { token: jwtToken, user: userData } = res.data;

      saveAuthenticatedUser(jwtToken, userData);

      return {
        success: true,
        user: userData
      };
    } catch (error) {
      return {
        success: false,
        message: getErrorMessage(
          error,
          'Login failed. Please check your credentials.'
        )
      };
    } finally {
      setLoading(false);
    }
  };

  const registerUser = async (formData) => {
    if (!formData || typeof formData !== 'object') {
      return {
        success: false,
        message: 'Invalid registration information.'
      };
    }

    setLoading(true);

    try {
      const res = await axios.post('/api/auth/register', formData);

      if (!isValidAuthResponse(res.data)) {
        return {
          success: false,
          message: 'Invalid registration response from server.'
        };
      }

      const { token: jwtToken, user: userData } = res.data;

      saveAuthenticatedUser(jwtToken, userData);

      return {
        success: true,
        user: userData
      };
    } catch (error) {
      return {
        success: false,
        message: getErrorMessage(
          error,
          'Registration failed. Please try again.'
        )
      };
    } finally {
      setLoading(false);
    }
  };

  const logoutUser = () => {
    clearStoredAuthData();

    delete axios.defaults.headers.common.Authorization;

    setUser(null);
    setToken(null);
  };

  const updateUser = (newUserData) => {
    if (
      !newUserData ||
      typeof newUserData !== 'object' ||
      Array.isArray(newUserData)
    ) {
      return;
    }

    setUser((previousUser) => {
      if (!previousUser) return previousUser;

      const updatedUser = {
        ...previousUser,
        ...newUserData
      };

      try {
        localStorage.setItem(
          USER_STORAGE_KEY,
          JSON.stringify(updatedUser)
        );
      } catch {
        // Keep the updated user in current application state.
      }

      return updatedUser;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        loginUser,
        registerUser,
        logoutUser,
        updateUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      'useAuth must be used inside an AuthProvider.'
    );
  }

  return context;
};
