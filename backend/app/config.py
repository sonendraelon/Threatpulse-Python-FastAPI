from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    mongodb_uri: str = "mongodb://mongo:27017"
    mongodb_db: str = "threatpulse"

    redis_url: str = "redis://redis:6379/0"

    jwt_secret: str = "change-me-in-production-use-openssl-rand-hex-32"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24

    celery_broker_url: str = "redis://redis:6379/1"
    celery_result_backend: str = "redis://redis:6379/2"

    cache_ttl_seconds: int = 60
    cors_origins: str = "http://localhost:5173,http://localhost:3000,http://localhost:8080"


settings = Settings()
