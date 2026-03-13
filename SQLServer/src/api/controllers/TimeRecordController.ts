import { Request, Response } from 'express';
import { TimeRecordService } from '../../domain/services/TimeRecordService';

type UploadedPhoto = {
  filename: string;
};

export class TimeRecordController {
  constructor(private service: TimeRecordService) {}

  create = async (req: Request, res: Response) => {
    try {
      const { cedula, recordType, coordinates, sedeId } = req.body;
      const photo = (req as Request & { file?: UploadedPhoto }).file;
      const normalizedRecordType =
        recordType === 'entrada' || recordType === 'salida' ? recordType : null;

      if (!cedula || !normalizedRecordType) {
        return res.status(400).json({ message: 'Cedula y recordType son requeridos' });
      }

      if (!photo) {
        return res.status(400).json({ message: 'La foto es obligatoria para registrar la jornada' });
      }

      const photoUrl = `/uploads/${photo.filename}`;

      const record = await this.service.createRecord({
        employeeCedula: cedula,
        sedeId,
        recordType: normalizedRecordType,
        coordinates,
        photoUrl
      });

      const statusCode = normalizedRecordType === 'salida' ? 200 : 201;
      res.status(statusCode).json(record);
    } catch (err: any) {
      res.status(400).json({ message: err.message || 'Error al crear registro' });
    }
  };

  list = async (req: Request, res: Response) => {
    const { dateFrom, dateTo, sedeId, search } = req.query as any;
    const from = dateFrom ? new Date(dateFrom) : new Date('1970-01-01');
    const to = dateTo ? new Date(dateTo) : new Date();
    const records = await this.service.listByDateRange(from, to, sedeId, search);
    res.json(records);
  };
}
