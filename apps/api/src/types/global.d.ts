declare namespace NodeJS {
  interface ProcessEnv {
    NODE_ENV: 'development' | 'production' | 'test';
    PORT: string;
    DATABASE_URL: string;
    REDIS_HOST: string;
    REDIS_PORT: string;
    JWT_SECRET: string;
    JWT_EXPIRES_IN: string;
    FRONTEND_URL: string;
    GOOGLE_MAPS_API_KEY: string;
    GMAIL_USER: string;
    GMAIL_APP_PASSWORD: string;
    EMAIL_FROM: string;
    PYTHON_WORKER_URL: string;
    UPLOAD_DIR: string;
    MAX_FILE_SIZE: string;
  }
}
