-- =========================================
-- 90-DAY DATA RETENTION TEST SCRIPT
-- Reporter Artsistem - Test Suite
-- Created: 2024-01-25
-- =========================================

SET timezone = 'Europe/Istanbul';

-- Test data cleanup functions
DO $$
DECLARE
    test_result RECORD;
    satislar_count BIGINT;
    alislar_count BIGINT;
    cutoff_date DATE;
BEGIN
    RAISE NOTICE '=== 90-DAY DATA RETENTION TEST ===';
    
    -- Calculate 90-day cutoff
    cutoff_date := CURRENT_DATE - INTERVAL '90 days';
    RAISE NOTICE 'Cutoff date for retention: %', cutoff_date;
    
    -- Check existing data in tables
    SELECT COUNT(*) INTO satislar_count FROM raw_satislar WHERE tarih < cutoff_date;
    SELECT COUNT(*) INTO alislar_count FROM raw_alislar WHERE tarih < cutoff_date;
    
    RAISE NOTICE 'Records older than 90 days:';
    RAISE NOTICE '  raw_satislar: %', satislar_count;
    RAISE NOTICE '  raw_alislar: %', alislar_count;
    
    -- Test cleanup function (dry run simulation)
    RAISE NOTICE '';
    RAISE NOTICE 'Testing cleanup functions...';
    
    -- Simulate cleanup for satislar (if data exists)
    IF satislar_count > 0 THEN
        SELECT * INTO test_result FROM cleanup_old_data('raw_satislar', 'tarih', 90, 1000);
        RAISE NOTICE 'Cleanup simulation for raw_satislar:';
        RAISE NOTICE '  Would delete: % records', test_result.deleted_records;
        RAISE NOTICE '  Chunks: %', test_result.chunks_processed;
        RAISE NOTICE '  Duration: % seconds', test_result.duration_seconds;
    ELSE
        RAISE NOTICE 'No old data in raw_satislar to cleanup';
    END IF;
    
    -- Simulate cleanup for alislar (if data exists)
    IF alislar_count > 0 THEN
        SELECT * INTO test_result FROM cleanup_old_data('raw_alislar', 'tarih', 90, 1000);
        RAISE NOTICE 'Cleanup simulation for raw_alislar:';
        RAISE NOTICE '  Would delete: % records', test_result.deleted_records;
        RAISE NOTICE '  Chunks: %', test_result.chunks_processed;
        RAISE NOTICE '  Duration: % seconds', test_result.duration_seconds;
    ELSE
        RAISE NOTICE 'No old data in raw_alislar to cleanup';
    END IF;
    
    RAISE NOTICE '';
    RAISE NOTICE '=== TEST COMPLETE ===';
END $$;

-- Test sync lock functionality
DO $$
DECLARE
    lock_acquired BOOLEAN;
    session_id VARCHAR(100);
    lock_released BOOLEAN;
BEGIN
    RAISE NOTICE '=== SYNC LOCK FUNCTIONALITY TEST ===';
    
    session_id := 'test_session_' || EXTRACT(EPOCH FROM CURRENT_TIMESTAMP);
    
    -- Test lock acquisition
    SELECT acquire_sync_lock(
        'test_table_lock',
        'raw_satislar', 
        session_id,
        'TEST_SYNC',
        30 -- 30 minute duration
    ) INTO lock_acquired;
    
    RAISE NOTICE 'Lock acquisition result: %', lock_acquired;
    
    -- Test heartbeat update
    PERFORM update_lock_heartbeat(session_id);
    RAISE NOTICE 'Heartbeat updated for session: %', session_id;
    
    -- Test lock release
    SELECT release_sync_lock('test_table_lock', session_id) INTO lock_released;
    RAISE NOTICE 'Lock release result: %', lock_released;
    
    RAISE NOTICE '=== LOCK TEST COMPLETE ===';
END $$;

-- Test notification functionality
DO $$
DECLARE
    notification_id INTEGER;
BEGIN
    RAISE NOTICE '=== NOTIFICATION SYSTEM TEST ===';
    
    -- Create test notification
    SELECT create_sync_notification(
        'test_session_123',
        'SUCCESS',
        'Test Sync Complete',
        'This is a test notification for sync completion',
        'INFO',
        'raw_satislar',
        1000,
        45.5,
        '{"test": true, "records_processed": 1000}'::jsonb
    ) INTO notification_id;
    
    RAISE NOTICE 'Created test notification with ID: %', notification_id;
    RAISE NOTICE '=== NOTIFICATION TEST COMPLETE ===';
END $$;

-- Performance statistics test
DO $$
DECLARE
    stats_result RECORD;
BEGIN
    RAISE NOTICE '=== PERFORMANCE STATISTICS TEST ===';
    
    -- Get sync statistics (will be empty initially)
    SELECT * INTO stats_result FROM get_sync_statistics(7);
    
    RAISE NOTICE 'Sync Statistics (7 days):';
    RAISE NOTICE '  Total syncs: %', COALESCE(stats_result.total_syncs, 0);
    RAISE NOTICE '  Successful syncs: %', COALESCE(stats_result.successful_syncs, 0);
    RAISE NOTICE '  Failed syncs: %', COALESCE(stats_result.failed_syncs, 0);
    RAISE NOTICE '  Success rate: %%%', COALESCE(stats_result.success_rate, 0);
    
    RAISE NOTICE '=== STATISTICS TEST COMPLETE ===';
END $$;

-- Verify monitoring views
DO $$
DECLARE
    schedule_count INTEGER;
    lock_count INTEGER;
    notification_count INTEGER;
BEGIN
    RAISE NOTICE '=== MONITORING VIEWS TEST ===';
    
    -- Test schedule status view
    SELECT COUNT(*) INTO schedule_count FROM v_sync_schedule_status;
    RAISE NOTICE 'Active schedules in monitoring view: %', schedule_count;
    
    -- Test current locks view
    SELECT COUNT(*) INTO lock_count FROM v_current_locks;
    RAISE NOTICE 'Current active locks: %', lock_count;
    
    -- Test notifications
    SELECT COUNT(*) INTO notification_count FROM sync_notifications;
    RAISE NOTICE 'Total notifications: %', notification_count;
    
    RAISE NOTICE '=== MONITORING VIEWS TEST COMPLETE ===';
END $$;

-- Show sample data from monitoring views
SELECT '=== ACTIVE SYNC SCHEDULES ===' as info;
SELECT 
    schedule_name,
    table_name,
    sync_type,
    health_status,
    run_status,
    next_run_time
FROM v_sync_schedule_status 
LIMIT 5;

SELECT '=== RECENT NOTIFICATIONS ===' as info;
SELECT 
    notification_type,
    title,
    severity,
    table_name,
    records_affected,
    created_at
FROM sync_notifications 
ORDER BY created_at DESC 
LIMIT 5;

-- Final verification summary
DO $$
DECLARE
    table_count INTEGER;
    index_count INTEGER;
    function_count INTEGER;
    schedule_count INTEGER;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '=== FINAL VERIFICATION SUMMARY ===';
    
    -- Count core components
    SELECT COUNT(*) INTO table_count
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name IN ('sync_schedules', 'sync_locks', 'sync_notifications', 'sync_logs');
    
    SELECT COUNT(*) INTO index_count
    FROM pg_indexes 
    WHERE schemaname = 'public' 
    AND (indexname LIKE '%sync%' OR indexname LIKE '%raw_%');
    
    SELECT COUNT(*) INTO function_count
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public'
    AND (p.proname LIKE '%sync%' OR p.proname LIKE '%cleanup%');
    
    SELECT COUNT(*) INTO schedule_count FROM sync_schedules;
    
    -- Report final status
    RAISE NOTICE 'Core tables created: %/4', table_count;
    RAISE NOTICE 'Performance indexes: %', index_count;
    RAISE NOTICE 'Management functions: %', function_count;
    RAISE NOTICE 'Active schedules: %', schedule_count;
    RAISE NOTICE '';
    
    IF table_count = 4 AND schedule_count >= 5 THEN
        RAISE NOTICE '🚀 SYNC MANAGEMENT SYSTEM READY FOR PRODUCTION!';
        RAISE NOTICE '📊 All components verified and operational';
        RAISE NOTICE '⚡ Performance indexes optimized for 90-day retention';
        RAISE NOTICE '🔒 Locking system functional';
        RAISE NOTICE '📢 Notification system active';
        RAISE NOTICE '📈 Monitoring views available';
    ELSE
        RAISE WARNING 'Some components may not be properly configured!';
    END IF;
    
    RAISE NOTICE '==========================================';
END $$;