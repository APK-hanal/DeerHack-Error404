from uuid import UUID

from sqlalchemy.orm import Session

from app.models import AuditLog, Notification, NotificationChannel


def log_audit(
    db: Session,
    entity_type: str,
    entity_id: UUID,
    action: str,
    actor_id: UUID | None,
    metadata: dict | list | None,
) -> AuditLog:
    entry = AuditLog(
        entity_type=entity_type,
        entity_id=entity_id,
        action=action,
        actor_id=actor_id,
        metadata_json=metadata,
    )
    db.add(entry)
    return entry


def notify_user(
    db: Session,
    user_id: UUID,
    message: str,
    include_sms_mock: bool = False,
) -> list[Notification]:
    notifications = [
        Notification(
            user_id=user_id,
            message=message,
            channel=NotificationChannel.IN_APP,
        )
    ]
    if include_sms_mock:
        notifications.append(
            Notification(
                user_id=user_id,
                message=message,
                channel=NotificationChannel.SMS_MOCK,
            )
        )
    db.add_all(notifications)
    return notifications
