from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Literal


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file='.env', env_file_encoding='utf-8', extra='ignore')

    # App
    app_name: str = 'VulnScan Portal'
    environment: Literal['development', 'staging', 'production'] = 'development'
    secret_key: str = 'change-me-in-production'
    access_token_expire_minutes: int = 480

    # Database
    database_url: str = 'postgresql+asyncpg://vuln:vuln@localhost/vulndb'

    # Redis / Celery
    redis_url: str = 'redis://localhost:6379/0'

    # Hosting: 'lambda' | 'cloud_run' | 'local'
    hosting_backend: Literal['lambda', 'cloud_run', 'local'] = 'local'

    # AWS
    aws_region: str = 'us-east-1'
    aws_scan_queue_url: str = ''
    aws_results_bucket: str = ''

    # GCP
    gcp_project_id: str = ''
    gcp_region: str = 'us-central1'
    gcp_scan_job_name: str = 'vuln-scan-worker'

    # IAM / RBAC sync
    iam_sync_enabled: bool = False
    aws_iam_group_prefix: str = 'vuln-scan'
    gcp_iam_custom_role_prefix: str = 'vulnScan'


settings = Settings()
