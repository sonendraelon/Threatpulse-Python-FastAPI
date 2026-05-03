from celery.result import AsyncResult
from fastapi import APIRouter, Depends

from app.deps import get_current_user_id
from app.schemas import IngestJobResponse, TaskStatusResponse
from celery_app import celery_app

router = APIRouter(prefix="/ingest", tags=["ingest"])


@router.post("/trigger", response_model=IngestJobResponse)
async def trigger_ingest(_: str = Depends(get_current_user_id)):
    from worker.tasks import ingest_mock_feeds

    async_result = ingest_mock_feeds.delay()
    return IngestJobResponse(task_id=str(async_result.id))


@router.get("/status/{task_id}", response_model=TaskStatusResponse)
async def ingest_status(task_id: str, _: str = Depends(get_current_user_id)):
    r = AsyncResult(task_id, app=celery_app)
    result = r.result if r.successful() else None
    return TaskStatusResponse(task_id=task_id, state=r.state, result=result)
