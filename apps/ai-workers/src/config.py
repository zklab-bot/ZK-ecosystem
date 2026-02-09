from pydantic_settings import BaseSettings
from pydantic import Field


class Settings(BaseSettings):
    # Database
    database_url: str = Field(
        default="postgresql://zkuser:zkpass@localhost:5432/zkdb",
        description="PostgreSQL connection string",
    )

    # Redis
    redis_host: str = Field(default="localhost")
    redis_port: int = Field(default=6379)

    # Celery
    celery_broker_url: str = Field(
        default="redis://localhost:6379/0",
        description="Celery broker URL (Redis)",
    )
    celery_result_backend: str = Field(
        default="redis://localhost:6379/1",
        description="Celery result backend URL",
    )

    # AI APIs
    anthropic_api_key: str = Field(
        default="",
        description="Anthropic API key for Claude",
    )
    google_ai_api_key: str = Field(
        default="",
        description="Google AI API key for Gemini",
    )

    # Node.js API Gateway
    node_api_url: str = Field(
        default="http://localhost:3001",
        description="Node.js API Gateway URL for webhooks",
    )

    # Server
    port: int = Field(default=8000)

    # Worker settings
    dossier_max_retries: int = Field(default=3)
    website_max_retries: int = Field(default=3)
    webhook_timeout: float = Field(default=30.0)

    # Storage
    storage_base_path: str = Field(
        default="./storage",
        description="Base path for generated files",
    )

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = False


settings = Settings()
