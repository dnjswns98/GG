import axios from "axios";

export const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL,
    timeout: 30000, // 30초로 증가 (캐시 무효화 작업 대기)
    paramsSerializer: (params) => {
        const searchParams = new URLSearchParams();
        for (const key in params) {
            const value = params[key];
            if (Array.isArray(value)) {
                // 배열인 경우: languages[]=ko 대신 languages=ko&languages=en 형태로 변환
                searchParams.append(key, value.join(','));
            } else if (value !== undefined && value !== null) {
                searchParams.append(key, value);
            }
        }
        return searchParams.toString();
    },
})

let accessToken: string | null = null
export const setAccessToken = (t: string | null) => (accessToken = t)

// Request interceptor to add access token
api.interceptors.request.use(
    (config) => {
        // Only add Authorization header if we have a valid, non-null token
        // Filter out null, undefined, and string literals "null" or "undefined"
        if (
            accessToken &&
            accessToken !== 'null' &&
            accessToken !== 'undefined' &&
            accessToken.trim() !== ''
        ) {
            config.headers.Authorization = `Bearer ${accessToken}`
        }
        return config
    },
    (error) => {
        return Promise.reject(error)
    }
)

// Response interceptor for error handling
api.interceptors.response.use(
    (res) => res,
    async (error) => {
        const { response } = error

        if (!response) {
            return Promise.reject(error)
        }

        // Handle 401 Unauthorized
        if (response.status === 401) {
            // Clear invalid token to prevent subsequent requests from failing
            accessToken = null

            // Clear from localStorage if it exists
            if (typeof window !== 'undefined') {
                localStorage.removeItem('accessToken')
                localStorage.removeItem('token')
            }

            console.warn('Authentication failed - token has been cleared')
        }

        return Promise.reject(error)
    }
)

// Chatbot API client (uses Vite proxy in development)
export const chatApiClient = axios.create({
    baseURL: "",
    timeout: 30000, // 30 seconds for AI responses
})

// Sub API client for separate backend (e.g., popular games)
export const recommendationApiClient = axios.create({
  baseURL: import.meta.env.VITE_RECOMMEND_API_BASE_URL,
  timeout: 15000,
});
