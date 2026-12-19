CREATE TABLE IF NOT EXISTS members(name TEXT PRIMARY KEY NOT NULL);
INSERT OR IGNORE INTO members VALUES ('Аня'),('Марк'),('Лев'),('Соня');
CREATE TABLE IF NOT EXISTS events(
 seq INTEGER PRIMARY KEY AUTOINCREMENT, task INTEGER NOT NULL,
 version INTEGER NOT NULL CHECK(version>=1), kind TEXT NOT NULL CHECK(kind IN('created','moved')),
 title TEXT NOT NULL, owner TEXT NOT NULL REFERENCES members(name),
 stage INTEGER NOT NULL CHECK(stage BETWEEN 0 AND 2),
 UNIQUE(task,version)
);
INSERT OR IGNORE INTO events(seq,task,version,kind,title,owner,stage) VALUES
 (1,1,1,'created','Подготовить браслеты для гостей','Аня',0),
 (2,2,1,'created','Сверить список артистов','Марк',0),
 (3,3,1,'created','Настроить свет на сцене','Лев',1),
 (4,4,1,'created','Развесить афиши у входа','Соня',1),
 (5,5,1,'created','Принять оборудование','Марк',2);
CREATE VIEW IF NOT EXISTS board AS
 SELECT * FROM events e WHERE version=(SELECT MAX(version) FROM events WHERE task=e.task);

CREATE TABLE IF NOT EXISTS change_log(
    seq INTEGER PRIMARY KEY,
    action TEXT NOT NULL,
    entity TEXT NOT NULL,
    value INTEGER NOT NULL,
    created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER IF NOT EXISTS audit_events
AFTER INSERT ON events
BEGIN
    INSERT INTO change_log(action,entity,value)
    VALUES('переход',NEW.task || '/' || NEW.version,NEW.stage);
END;
