/* DBA review only. Replace the example Windows identity with the actual collector task account.
   The script grants SELECT on one raw reader table only; it does not modify Prime punches. */
USE [master];
-- CREATE LOGIN [ASSM-SERVER\HrmsCollector] FROM WINDOWS;
USE [PrimeERP_ASSM];
-- CREATE USER [ASSM-SERVER\HrmsCollector] FOR LOGIN [ASSM-SERVER\HrmsCollector];
-- GRANT SELECT ON OBJECT::dbo.hr_card_reader_data_21 TO [ASSM-SERVER\HrmsCollector];
