export class WishlistItem {
  userId: string;
  offerId: string;
  createdAt: Date;

  constructor(props?: Partial<WishlistItem>) {
    if (props) {
      this.userId = props.userId!;
      this.offerId = props.offerId!;
      this.createdAt = props.createdAt ?? new Date();
    }
  }
}
