create table if not exists tenant_migrations (
    id bigint auto_increment primary key,
    applied_at datetime not null default current_timestamp
);
