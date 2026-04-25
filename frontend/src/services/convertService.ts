import { sharedConvertService } from '@/services/convert/sharedConvertService'
import { pdfConvertService } from '@/services/convert/pdfConvertService'
import { imageConvertService } from '@/services/convert/imageConvertService'

export const convertService = {
  ...sharedConvertService,
  ...pdfConvertService,
  ...imageConvertService,
}
