declare module 'swagger-jsdoc' {
  namespace swaggerJsdoc {
    export interface Options {
      [key: string]: any;
    }
  }
  function swaggerJsdoc(options?: swaggerJsdoc.Options): any;
  export default swaggerJsdoc;
}
