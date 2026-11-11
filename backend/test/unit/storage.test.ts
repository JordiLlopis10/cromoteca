import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { LocalStorage } from '../../src/storage/localStorage';
import { S3Storage } from '../../src/storage/s3Storage';

describe('LocalStorage', () => {
  let directory: string;
  let storage: LocalStorage;

  beforeEach(async () => {
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'cromoteca-storage-'));
    storage = new LocalStorage(directory, 'http://api.test/');
  });

  afterEach(async () => {
    await fs.rm(directory, { recursive: true, force: true });
  });

  it('guarda y borra archivos', async () => {
    await storage.put('cards/u/c/a.webp', Buffer.from('contenido'));
    const target = path.join(directory, 'cards/u/c/a.webp');
    await expect(fs.readFile(target, 'utf8')).resolves.toBe('contenido');

    await storage.delete('cards/u/c/a.webp');
    await expect(fs.access(target)).rejects.toThrow();
  });

  it('borrar un archivo inexistente no es un error', async () => {
    await expect(storage.delete('no/existe.webp')).resolves.toBeUndefined();
  });

  it('traduce entre claves y URLs públicas', () => {
    const url = storage.urlFor('cards/a.webp');

    expect(url).toBe('http://api.test/media/cards/a.webp');
    expect(storage.keyFromUrl(url)).toBe('cards/a.webp');
    expect(storage.keyFromUrl('http://otro.test/media/a.webp')).toBeNull();
  });

  it('no permite salir del directorio de almacenamiento', async () => {
    await expect(storage.put('../fuera.txt', Buffer.from('x'))).rejects.toThrow('inválida');
    await expect(storage.delete('../../fuera.txt')).rejects.toThrow('inválida');
  });
});

describe('S3Storage', () => {
  const config = {
    endpoint: 'http://minio.test:9000',
    region: 'us-east-1',
    bucket: 'cromos',
    accessKeyId: 'key',
    secretAccessKey: 'secret',
    forcePathStyle: true,
    publicBaseUrl: 'http://cdn.test/cromos/',
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('sube el objeto con su tipo de contenido', async () => {
    const send = jest.spyOn(S3Client.prototype, 'send').mockResolvedValue({} as never);
    const storage = new S3Storage(config);

    await storage.put('cards/a.webp', Buffer.from('x'), 'image/webp');

    const command = send.mock.calls[0]?.[0] as PutObjectCommand;
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input).toMatchObject({
      Bucket: 'cromos',
      Key: 'cards/a.webp',
      ContentType: 'image/webp',
    });
  });

  it('borra el objeto por su clave', async () => {
    const send = jest.spyOn(S3Client.prototype, 'send').mockResolvedValue({} as never);
    const storage = new S3Storage(config);

    await storage.delete('cards/a.webp');

    const command = send.mock.calls[0]?.[0] as DeleteObjectCommand;
    expect(command).toBeInstanceOf(DeleteObjectCommand);
    expect(command.input).toMatchObject({ Bucket: 'cromos', Key: 'cards/a.webp' });
  });

  it('traduce entre claves y URLs públicas', () => {
    const storage = new S3Storage(config);

    expect(storage.urlFor('a.webp')).toBe('http://cdn.test/cromos/a.webp');
    expect(storage.keyFromUrl('http://cdn.test/cromos/a.webp')).toBe('a.webp');
    expect(storage.keyFromUrl('http://otro.test/a.webp')).toBeNull();
  });

  describe('prepare', () => {
    const notFound = Object.assign(new Error('NotFound'), { name: 'NotFound' });

    it('no hace nada si el bucket ya existe', async () => {
      const send = jest.spyOn(S3Client.prototype, 'send').mockResolvedValue({} as never);

      await new S3Storage(config).prepare();

      expect(send).toHaveBeenCalledTimes(1);
      expect(send.mock.calls[0]?.[0]).toBeInstanceOf(HeadBucketCommand);
    });

    it('crea el bucket con lectura pública si no existe', async () => {
      const send = jest
        .spyOn(S3Client.prototype, 'send')
        .mockRejectedValueOnce(notFound as never)
        .mockResolvedValue({} as never);

      await new S3Storage(config).prepare();

      const commands = send.mock.calls.map(([command]) => command);
      expect(commands[1]).toBeInstanceOf(CreateBucketCommand);
      const policyCommand = commands[2] as PutBucketPolicyCommand;
      expect(policyCommand).toBeInstanceOf(PutBucketPolicyCommand);
      expect(JSON.parse(policyCommand.input.Policy as string).Statement[0]).toMatchObject({
        Effect: 'Allow',
        Action: ['s3:GetObject'],
        Resource: ['arn:aws:s3:::cromos/*'],
      });
    });

    it('propaga cualquier otro error', async () => {
      jest.spyOn(S3Client.prototype, 'send').mockRejectedValue(new Error('sin acceso') as never);

      await expect(new S3Storage(config).prepare()).rejects.toThrow('sin acceso');
    });

    it('en AWS no toca nada: el bucket se aprovisiona aparte', async () => {
      const send = jest.spyOn(S3Client.prototype, 'send').mockResolvedValue({} as never);

      await new S3Storage({ ...config, endpoint: undefined }).prepare();

      expect(send).not.toHaveBeenCalled();
    });
  });
});
