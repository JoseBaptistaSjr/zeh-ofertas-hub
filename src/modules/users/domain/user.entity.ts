export class User {
  readonly id: string;
  readonly email: string;
  readonly password: string;
  readonly name?: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;

  constructor(props?: {
    id: string;
    email: string;
    password: string;
    name?: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    if (props) {
      this.id = props.id;
      this.email = props.email;
      this.password = props.password;
      this.name = props.name;
      this.createdAt = props.createdAt;
      this.updatedAt = props.updatedAt;
    }
  }
}
