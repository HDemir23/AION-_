import { describe, it, expect } from '@jest/globals';
import { logger, log, LogLevel, logError, logPerformance } from '../../../src/utils/logger.js';

describe('Logger', () => {
  it('should export a pino logger instance', () => {
    expect(logger).toBeDefined();
    expect(typeof logger.info).toBe('function');
    expect(typeof logger.error).toBe('function');
    expect(typeof logger.warn).toBe('function');
    expect(typeof logger.debug).toBe('function');
    expect(typeof logger.fatal).toBe('function');
  });

  it('should export a log convenience object', () => {
    expect(log).toBeDefined();
    expect(typeof log.info).toBe('function');
    expect(typeof log.error).toBe('function');
    expect(typeof log.warn).toBe('function');
    expect(typeof log.debug).toBe('function');
    expect(typeof log.fatal).toBe('function');
  });

  it('should log info messages without throwing', () => {
    expect(() => log.info('Test message', { key: 'value' })).not.toThrow();
  });

  it('should log debug messages without throwing', () => {
    expect(() => log.debug('Debug message', { key: 'value' })).not.toThrow();
  });

  it('should log warning messages without throwing', () => {
    expect(() => log.warn('Warning message', { key: 'value' })).not.toThrow();
  });

  it('should log error messages without throwing', () => {
    const error = new Error('Test error');
    expect(() => log.error('Error message', error, { key: 'value' })).not.toThrow();
  });

  it('should log error messages with non-Error objects', () => {
    expect(() => log.error('Error message', { code: 'FAIL' })).not.toThrow();
  });

  it('should log fatal messages without throwing', () => {
    const error = new Error('Fatal error');
    expect(() => log.fatal('Fatal message', error, { key: 'value' })).not.toThrow();
  });

  it('should export LogLevel enum', () => {
    expect(LogLevel.Debug).toBe('debug');
    expect(LogLevel.Info).toBe('info');
    expect(LogLevel.Warn).toBe('warn');
    expect(LogLevel.Error).toBe('error');
    expect(LogLevel.Fatal).toBe('fatal');
  });

  it('should export logError helper', () => {
    expect(() => logError('test-context', new Error('test'))).not.toThrow();
  });

  it('should export logPerformance helper', () => {
    expect(() => logPerformance('test-op', 150)).not.toThrow();
  });
});
