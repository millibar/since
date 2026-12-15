import { createMemoryRepository } from '../../../src/data/memoryRepository';
import { repositoryContract } from './repositoryContract';

repositoryContract('インメモリ', async () => createMemoryRepository());
