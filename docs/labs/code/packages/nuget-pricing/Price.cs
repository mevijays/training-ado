namespace Contoso.Pricing;

public static class Price
{
    /// <summary>Price after a discount in percent, rounded to two decimals.</summary>
    public static decimal Discount(decimal price, decimal percent)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(price);
        ArgumentOutOfRangeException.ThrowIfNegative(percent);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(percent, 100);
        return Math.Round(price * (100 - percent) / 100, 2);
    }
}
